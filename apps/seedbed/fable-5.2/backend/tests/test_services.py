from collections.abc import Sequence

import pytest
from sqlmodel import Session, select

from app import services, tasks
from app.checker import CheckOutcome
from app.models import Check, Incident, saved_id

from .helpers import FAIL, OK, T0, make_monitor, minutes, record


def incidents(session: Session) -> Sequence[Incident]:
    return session.exec(select(Incident).order_by(Incident.id)).all()


def test_check_is_recorded(session: Session) -> None:
    monitor = make_monitor(session)
    check = record(session, monitor, CheckOutcome(False, 503, 120), T0)
    assert check is not None
    assert (check.status_code, check.response_time_ms, check.passed) == (503, 120, False)
    assert check.checked_at == T0
    session.refresh(monitor)
    assert monitor.last_checked_at == T0


def test_one_failure_does_not_open_an_incident(session: Session) -> None:
    monitor = make_monitor(session)
    record(session, monitor, OK, T0)
    record(session, monitor, FAIL, T0 + minutes(1))
    session.refresh(monitor)
    assert monitor.status == "up"
    assert incidents(session) == []


def test_two_failures_in_a_row_open_one_incident(session: Session) -> None:
    monitor = make_monitor(session)
    record(session, monitor, OK, T0)
    record(session, monitor, FAIL, T0 + minutes(1))
    record(session, monitor, FAIL, T0 + minutes(2))
    record(session, monitor, FAIL, T0 + minutes(3))
    session.refresh(monitor)
    assert monitor.status == "down"
    [the_same_incident] = incidents(session)
    assert the_same_incident.started_at == T0 + minutes(2)
    assert the_same_incident.resolved_at is None


def test_failures_must_be_consecutive(session: Session) -> None:
    monitor = make_monitor(session)

    for index, outcome in enumerate([FAIL, OK, FAIL, OK, FAIL]):
        record(session, monitor, outcome, T0 + minutes(index))

    assert incidents(session) == []


def test_incident_closes_on_next_passing_check(session: Session) -> None:
    monitor = make_monitor(session)

    for index, outcome in enumerate([FAIL, FAIL, OK]):
        record(session, monitor, outcome, T0 + minutes(index))

    session.refresh(monitor)
    assert monitor.status == "up"
    [incident] = incidents(session)
    assert incident.resolved_at == T0 + minutes(2)

    record(session, monitor, FAIL, T0 + minutes(3))
    record(session, monitor, FAIL, T0 + minutes(4))
    assert [incident.resolved_at is None for incident in incidents(session)] == [False, True]


def test_new_monitor_that_never_passed_goes_down_after_two_failures(session: Session) -> None:
    monitor = make_monitor(session)
    record(session, monitor, FAIL, T0)
    session.refresh(monitor)
    assert monitor.status == "pending"
    record(session, monitor, FAIL, T0 + minutes(1))
    session.refresh(monitor)
    assert monitor.status == "down"


def test_result_is_dropped_if_paused_deleted_or_url_changed(session: Session) -> None:
    monitor = make_monitor(session)
    assert services.record_check(session, saved_id(monitor), "https://old.example.com", OK, T0) is None
    assert services.record_check(session, 9999, monitor.url, OK, T0) is None
    services.pause_monitor(session, monitor, T0)
    assert record(session, monitor, OK, T0) is None
    assert session.exec(select(Check)).all() == []


def test_pause_closes_open_incident_and_resume_checks_immediately(session: Session) -> None:
    monitor = make_monitor(session)
    record(session, monitor, FAIL, T0)
    record(session, monitor, FAIL, T0 + minutes(1))
    services.pause_monitor(session, monitor, T0 + minutes(2))
    [incident] = incidents(session)
    assert incident.resolved_at == T0 + minutes(2)

    services.resume_monitor(session, monitor, T0 + minutes(30))
    session.refresh(monitor)
    assert (monitor.paused, monitor.status, monitor.consecutive_failures) == (False, "pending", 0)
    assert monitor.next_check_at == T0 + minutes(30)
    record(session, monitor, FAIL, T0 + minutes(30))
    assert len(incidents(session)) == 1


def test_claim_due_monitors_respects_interval_and_pause(session: Session) -> None:
    one = make_monitor(session, name="one", interval_minutes=1, next_check_at=T0)
    five = make_monitor(session, name="five", interval_minutes=5, next_check_at=T0)
    make_monitor(session, name="later", next_check_at=T0 + minutes(10))
    make_monitor(session, name="paused", paused=True, next_check_at=T0)

    assert sorted(services.claim_due_monitors(session, T0)) == [(one.id, 1), (five.id, 5)]
    before_the_interval_elapsed = T0 + minutes(0.5)
    assert services.claim_due_monitors(session, before_the_interval_elapsed) == []
    assert services.claim_due_monitors(session, T0 + minutes(1)) == [(one.id, 1)]
    assert sorted(services.claim_due_monitors(session, T0 + minutes(5))) == [(one.id, 1), (five.id, 5)]


def test_claim_keeps_cadence_when_slightly_late_but_restarts_it_when_very_late(session: Session) -> None:
    monitor = make_monitor(session, next_check_at=T0)
    slightly_late = T0 + minutes(0.1)
    services.claim_due_monitors(session, slightly_late)
    session.refresh(monitor)
    assert monitor.next_check_at == T0 + minutes(1)

    very_late = T0 + minutes(1.6)
    services.claim_due_monitors(session, very_late)
    session.refresh(monitor)
    assert monitor.next_check_at == T0 + minutes(2.6)


def test_claim_does_not_burst_after_downtime(session: Session) -> None:
    monitor = make_monitor(session, next_check_at=T0)
    later = T0 + minutes(60)
    assert len(services.claim_due_monitors(session, later)) == 1
    assert services.claim_due_monitors(session, later) == []
    session.refresh(monitor)
    assert monitor.next_check_at == later + minutes(1)


def test_uptime_only_counts_checks_in_window(session: Session) -> None:
    monitor = make_monitor(session)
    other = make_monitor(session, name="other")
    outside_the_window = T0 - minutes(60)
    record(session, monitor, FAIL, outside_the_window)

    for index, outcome in enumerate([OK, OK, OK, FAIL]):
        record(session, monitor, outcome, T0 + minutes(index))

    uptime = services.uptime_by_monitor(session, since=T0)
    assert uptime == {monitor.id: 75.0}
    assert other.id not in uptime


def test_prune_old_checks(session: Session) -> None:
    monitor = make_monitor(session)
    record(session, monitor, OK, T0)
    record(session, monitor, OK, T0 + minutes(10))
    assert services.prune_old_checks(session, before=T0 + minutes(5)) == 1
    assert [check.checked_at for check in session.exec(select(Check)).all()] == [T0 + minutes(10)]


def test_check_monitor_task_records_result(session: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    monitor = make_monitor(session)
    urls = []

    def fake_check(url: str) -> CheckOutcome:
        urls.append(url)

        return FAIL

    monkeypatch.setattr(tasks, "perform_check", fake_check)
    tasks.check_monitor(monitor.id)
    tasks.check_monitor(monitor.id)
    assert urls == [monitor.url] * 2
    assert len(session.exec(select(Check)).all()) == 2
    assert len(incidents(session)) == 1


def test_check_monitor_task_skips_paused_and_missing(session: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    monitor = make_monitor(session, paused=True)
    monkeypatch.setattr(tasks, "perform_check", lambda url: 1 / 0)
    tasks.check_monitor(monitor.id)
    tasks.check_monitor(9999)


def test_dispatch_task_enqueues_due_monitors(session: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    monitor = make_monitor(session, interval_minutes=5)
    make_monitor(session, paused=True)
    first_due = monitor.next_check_at
    sent = []

    def fake_apply_async(args: list[int], expires: float) -> None:
        sent.append((args, expires))

    monkeypatch.setattr(tasks.check_monitor, "apply_async", fake_apply_async)
    assert tasks.dispatch_due_checks() == 1
    assert sent == [([monitor.id], 300)]
    assert tasks.dispatch_due_checks() == 0
    session.refresh(monitor)
    assert monitor.next_check_at > first_due

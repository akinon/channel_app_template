"""Alarm service wiring for the API."""
from channel_app.alarms.config import load_alarm_config
from channel_app.alarms.services import AlarmService


def build_alarm_service() -> AlarmService:
    """Reads ALARM_* env; an invalid value raises AlarmConfigError at startup."""
    return AlarmService(load_alarm_config())

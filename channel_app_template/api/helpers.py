import inspect

from channel_app_template.celery_app import app

# Tasks the application calls itself; not meant for the Trigger screen.
INTERNAL_TASKS = {"export_differences_to_csv"}


def get_task_map():
    task_map = {}
    for name, task in app.tasks.items():
        if name.startswith("celery.") or name in INTERNAL_TASKS:
            continue

        task_map[name] = task
    return task_map


def get_task_info_list():
    task_map = get_task_map()
    task_info_list = []

    for task_name, task in task_map.items():
        try:
            func = task.run
            sig = inspect.signature(func)
            args = list(sig.parameters.keys())
        except Exception:
            args = []

        task_info_list.append({"name": task_name, "args": args})

    return task_info_list


def get_task_status(task_id: str):
    async_result = app.AsyncResult(task_id)

    return {
        "task_id": task_id,
        "status": async_result.status,  # PENDING, STARTED, SUCCESS, FAILURE...
        "result": async_result.result if async_result.successful() else None,
        "error": str(async_result.result) if async_result.failed() else None,
        "ready": async_result.ready(),
    }

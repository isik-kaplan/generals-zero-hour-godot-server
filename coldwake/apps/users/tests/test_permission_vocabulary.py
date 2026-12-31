from apps.users.permissions import Permission


def test_the_live_vocabulary_declares_what_exists_today():
    assert set(Permission.declared()) == {
        "users:manage:user",
        "users:grant:rights",
        "users:delete:user",
        "users:export:user",
        "matches:play:online",
        "users:manage:site_settings",
        "scheduling:manage:scheduled_task",
        "tasks:view:task_run",
        "tasks:manage:task",
        "notifications:force:one_off_notice",
        "notifications:manage:notice_policy",
        "notifications:send:one_off_notice",
        "documents:manage:legal",
        "attachments:manage:attachment",
        "features:grant:feature",
    }
    assert Permission.USERS_GRANT_RIGHTS.requires == ("users:manage:user",)
    assert Permission.USERS_DELETE_USER.requires == ("users:manage:user",)
    assert Permission.TASKS_MANAGE_TASK.requires == ("tasks:view:task_run",)
    assert Permission.USERS_EXPORT_USER.requires == ("users:manage:user",)
    # Who may sign in, a task over everybody's data, what signup agrees to and where every notice goes stay with
    # people, never a token.
    assert [str(declaration) for declaration in Permission.declared() if not declaration.delegatable] == [
        "users:delete:user",
        "users:export:user",
        "users:manage:site_settings",
        "scheduling:manage:scheduled_task",
        "tasks:view:task_run",
        "tasks:manage:task",
        "documents:manage:legal",
        "attachments:manage:attachment",
        "features:grant:feature",
        "notifications:manage:notice_policy",
        "notifications:send:one_off_notice",
        "notifications:force:one_off_notice",
    ]

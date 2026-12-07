# @workel/n8n-nodes-workel

This is an n8n community node package for [Workel](https://workel.com), the all-in-one workspace for projects, tasks, calendar and time tracking.

It adds two nodes:

- **Workel**: create and update tasks, comment on them, attach files, create calendar events, log time, and look up projects, columns and members.
- **Workel Trigger**: start a workflow when a task is created, updated or completed, or when time is logged.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation) · [Operations](#operations) · [Credentials](#credentials) · [Compatibility](#compatibility) · [Usage](#usage) · [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and install `@workel/n8n-nodes-workel`.

## Operations

### Workel

| Resource | Operations |
| --- | --- |
| Task | Create, Get, Get Many, Update |
| Task Comment | Create, Get Many |
| Task Attachment | Upload |
| Event | Create, Get Many |
| Time Entry | Create, Get Many |
| Project | Get, Get Many, Get Columns |
| Member | Get Many |

Notes:

- **Task → Create** places the task in the chosen column, or in the project's first open column when no column is chosen.
- **Task → Update** can move a task to another column, including a column in another project. Moving a task to a "done" column completes it. Assignees, when given, replace the current assignees.
- **Task → Get Many** filters by project, column, status, due date and last update. **Title Contains** matches titles after fetching, because the Workel API has no text search.
- **Task Attachment → Upload** takes a file from an input binary field. Workel refuses script-bearing file types such as `.html`, `.svg` and `.js`.
- **Time Entry → Create** logs a finished block of time as the API key's owner. There is no live start/stop timer in the API.
- Every create request carries an idempotency key, so a retried request never creates a duplicate.

### Workel Trigger

| Trigger On | Fires when |
| --- | --- |
| Task Created | A new task is created |
| Task Updated | A task is created or any of its fields change |
| Task Completed | A task is moved to a done column. Tasks that were already complete when the workflow was activated don't fire when edited later. |
| Time Entry Logged | Time is logged on a task, or a running timer is stopped |

Each trigger can be limited to one project. The trigger polls Workel on the schedule you set in n8n, because the Workel API doesn't send webhooks.

## Credentials

The nodes connect with a Workel API key.

1. Sign in to [Workel](https://workel.com) as a workspace owner or admin.
2. Go to **Settings → Developers** and create an API key.
3. Grant only the scopes your workflows need:
   - `read:projects`, `read:tasks`, `read:members`, `read:events`, `read:time` for the trigger and for lookups
   - `write:tasks`, `write:comments`, `write:attachments`, `write:events`, `write:time` for the actions
4. In n8n, create a **Workel API** credential and paste the key.

An API key belongs to one workspace. To reach another workspace, create a second credential with a key from that workspace.

## Compatibility

Built and tested with n8n 2.x (`n8n-workflow` 2.49). Requires an n8n version that supports community nodes.

## Usage

- Use **Project → Get Columns** to find column IDs, then use them in **Task → Update** to move tasks across your board.
- Pair **Workel Trigger → Task Completed** with an email or chat node to tell a client when their work is done.
- Pair **Workel Trigger → Time Entry Logged** with a spreadsheet node to build timesheets.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Workel developer documentation](https://developer.workel.com)
- [Workel](https://workel.com)

## Version history

### 0.1.0

First release: the Workel node with tasks, task comments, task attachments, events, time entries, projects and members, and the Workel Trigger node.

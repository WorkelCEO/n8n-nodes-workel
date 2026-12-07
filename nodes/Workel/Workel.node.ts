import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	requestPath,
	type IDataObject,
	type IExecuteFunctions,
	type ILoadOptionsFunctions,
	type INodeExecutionData,
	type INodePropertyOptions,
	type INodeType,
	type INodeTypeDescription,
	type JsonObject,
} from 'n8n-workflow';
import {
	eventDescription,
	memberDescription,
	projectDescription,
	taskAttachmentDescription,
	taskCommentDescription,
	timeEntryDescription,
} from './resources/other';
import { taskDescription } from './resources/task';
import {
	flattenTask,
	removeEmpty,
	workelItemRequest,
	workelApiRequestAllItems,
} from './shared/transport';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function toDate(value: unknown): string | undefined {
	if (typeof value !== 'string' || value.trim() === '') return undefined;
	return value.trim().slice(0, 10);
}

function toTime(value: unknown, field: string, fn: IExecuteFunctions, itemIndex: number): string | undefined {
	if (typeof value !== 'string' || value.trim() === '') return undefined;
	const time = value.trim().slice(0, 5);
	if (!TIME_PATTERN.test(time)) {
		throw new NodeOperationError(fn.getNode(), `${field} must be a 24-hour time like 17:30`, {
			itemIndex,
		});
	}
	return time;
}

function toIso(value: unknown): string | undefined {
	if (typeof value !== 'string' || value.trim() === '') return undefined;
	const parsed = new Date(value);
	return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

export class Workel implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Workel',
		name: 'workel',
		icon: { light: 'file:../../icons/workel.svg', dark: 'file:../../icons/workel.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Manage tasks, events and time tracking in Workel',
		defaults: {
			name: 'Workel',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'workelApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Event', value: 'event' },
					{ name: 'Member', value: 'member' },
					{ name: 'Project', value: 'project' },
					{ name: 'Task', value: 'task' },
					{ name: 'Task Attachment', value: 'taskAttachment' },
					{ name: 'Task Comment', value: 'taskComment' },
					{ name: 'Time Entry', value: 'timeEntry' },
				],
				default: 'task',
			},
			...taskDescription,
			...taskCommentDescription,
			...taskAttachmentDescription,
			...eventDescription,
			...timeEntryDescription,
			...projectDescription,
			...memberDescription,
		],
	};

	methods = {
		loadOptions: {
			async getProjects(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const projects = await workelApiRequestAllItems.call(this, requestPath`/projects`, {}, 1000);
				return projects.map((project) => ({
					name: String(project.name),
					value: String(project.id),
				}));
			},

			async getColumns(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const projectId = this.getCurrentNodeParameter('projectId');
				if (typeof projectId !== 'string' || projectId === '') return [];
				const columns = await workelApiRequestAllItems.call(
					this,
					requestPath`/projects/${projectId}/cards`,
					{},
					500,
				);
				return [...columns]
					.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
					.map((column) => ({
						name: column.is_done ? `${String(column.name)} (done)` : String(column.name),
						value: String(column.id),
					}));
			},

			async getMembers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const members = await workelApiRequestAllItems.call(this, requestPath`/members`, {}, 1000);
				return members.map((member) => ({
					name: `${String(member.name)} (${String(member.email)})`,
					value: String(member.id),
				}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				const results = await runOperation(this, resource, operation, i);
				for (const json of results) {
					returnData.push({ json, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

async function getMany(
	fn: IExecuteFunctions,
	i: number,
	path: ReturnType<typeof requestPath>,
	qs: IDataObject = {},
): Promise<IDataObject[]> {
	const returnAll = fn.getNodeParameter('returnAll', i) as boolean;
	const limit = returnAll ? Number.POSITIVE_INFINITY : (fn.getNodeParameter('limit', i) as number);
	return workelApiRequestAllItems.call(fn, path, qs, limit);
}

async function runOperation(
	fn: IExecuteFunctions,
	resource: string,
	operation: string,
	i: number,
): Promise<IDataObject[]> {
	if (resource === 'task') return runTask(fn, operation, i);

	if (resource === 'taskComment') {
		const taskId = fn.getNodeParameter('taskId', i) as string;
		if (operation === 'create') {
			const body = fn.getNodeParameter('body', i) as string;
			const response = await workelItemRequest(
				fn,
				'POST',
				requestPath`/tasks/${taskId}/comments`,
				{},
				{ body },
			);
			return [response];
		}
		if (operation === 'getAll') {
			return getMany(fn, i, requestPath`/tasks/${taskId}/comments`);
		}
	}

	if (resource === 'taskAttachment' && operation === 'upload') {
		const taskId = fn.getNodeParameter('taskId', i) as string;
		const binaryPropertyName = fn.getNodeParameter('binaryPropertyName', i) as string;
		const binaryData = fn.helpers.assertBinaryData(i, binaryPropertyName);
		const buffer = await fn.helpers.getBinaryDataBuffer(i, binaryPropertyName);
		const form = new FormData();
		form.append(
			'file',
			new Blob([new Uint8Array(buffer)], { type: binaryData.mimeType || 'application/octet-stream' }),
			binaryData.fileName || 'file',
		);
		const response = await workelItemRequest(fn,
			'POST',
			requestPath`/tasks/${taskId}/attachments`,
			{},
			form,
		);
		return [response];
	}

	if (resource === 'event') {
		if (operation === 'create') {
			const additional = fn.getNodeParameter('additionalFields', i) as IDataObject;
			const repeat = (additional.repeat as string | undefined) ?? 'none';
			const body = removeEmpty({
				title: fn.getNodeParameter('title', i) as string,
				date: toDate(fn.getNodeParameter('date', i)),
				start_time: toTime(fn.getNodeParameter('startTime', i), 'Start Time', fn, i),
				end_time: toTime(fn.getNodeParameter('endTime', i), 'End Time', fn, i),
				repeat,
				repeat_interval: repeat === 'none' ? undefined : ((additional.repeatInterval as number) ?? 1),
				description: additional.description,
				location: additional.location,
				meet_link: additional.meetLink,
				color: additional.color,
				timezone: additional.timezone,
				project_id: additional.projectId,
				reminder_minutes_before: additional.reminderMinutesBefore,
				invited_users: additional.invitedUserIds,
			});
			const response = await workelItemRequest(
				fn,
				'POST',
				requestPath`/events`,
				{},
				body,
			);
			return [response];
		}
		if (operation === 'getAll') {
			const filters = fn.getNodeParameter('filters', i) as IDataObject;
			return getMany(fn, i, requestPath`/events`, { from: toIso(filters.from), to: toIso(filters.to) });
		}
	}

	if (resource === 'timeEntry') {
		if (operation === 'create') {
			const additional = fn.getNodeParameter('additionalFields', i) as IDataObject;
			const minutes = fn.getNodeParameter('durationMinutes', i) as number;
			const body = removeEmpty({
				task_id: fn.getNodeParameter('taskId', i) as string,
				duration_seconds: Math.round(minutes) * 60,
				started_at: toIso(additional.startedAt),
				note: additional.note,
				billable: additional.billable,
			});
			const response = await workelItemRequest(
				fn,
				'POST',
				requestPath`/time-entries`,
				{},
				body,
			);
			return [response];
		}
		if (operation === 'getAll') {
			const filters = fn.getNodeParameter('filters', i) as IDataObject;
			return getMany(fn, i, requestPath`/time-entries`, {
				from: toIso(filters.from),
				to: toIso(filters.to),
				project_id: filters.projectId,
				task_id: filters.taskId,
				user_id: filters.userId,
			});
		}
	}

	if (resource === 'project') {
		if (operation === 'getAll') return getMany(fn, i, requestPath`/projects`);
		const projectId = fn.getNodeParameter('projectId', i) as string;
		if (operation === 'get') {
			const response = await workelItemRequest(
				fn,
				'GET',
				requestPath`/projects/${projectId}`,
			);
			return [response];
		}
		if (operation === 'getColumns') {
			return workelApiRequestAllItems.call(fn, requestPath`/projects/${projectId}/cards`);
		}
	}

	if (resource === 'member' && operation === 'getAll') {
		return getMany(fn, i, requestPath`/members`);
	}

	throw new NodeOperationError(fn.getNode(), `The operation "${operation}" is not supported for "${resource}"`, {
		itemIndex: i,
	});
}

async function runTask(fn: IExecuteFunctions, operation: string, i: number): Promise<IDataObject[]> {
	if (operation === 'create') {
		const additional = fn.getNodeParameter('additionalFields', i) as IDataObject;
		const dueDate = toDate(additional.dueDate);
		const dueTime = toTime(additional.dueTime, 'Due Time', fn, i);
		if (dueTime && !dueDate) {
			throw new NodeOperationError(fn.getNode(), 'Due Time needs a Due Date', { itemIndex: i });
		}
		const columnId = additional.columnId as string | undefined;
		const body = removeEmpty({
			title_text: fn.getNodeParameter('title', i) as string,
			...(columnId ? { card_id: columnId } : { project_id: fn.getNodeParameter('projectId', i) as string }),
			description: additional.description,
			priority: additional.priority,
			progress: additional.progress,
			end_date: dueDate,
			end_time: dueTime,
			user_ids: additional.assigneeIds,
		});
		const response = await workelItemRequest(fn,
			'POST',
			requestPath`/tasks`,
			{},
			body,
		);
		return [flattenTask(response)];
	}

	if (operation === 'get') {
		const taskId = fn.getNodeParameter('taskId', i) as string;
		const response = await workelItemRequest(fn,
			'GET',
			requestPath`/tasks/${taskId}`,
		);
		return [flattenTask(response)];
	}

	if (operation === 'update') {
		const taskId = fn.getNodeParameter('taskId', i) as string;
		const fields = fn.getNodeParameter('updateFields', i) as IDataObject;
		const body = removeEmpty({
			title_text: fields.title,
			description: fields.description,
			priority: fields.priority,
			progress: fields.progress,
			end_date: toDate(fields.dueDate),
			end_time: toTime(fields.dueTime, 'Due Time', fn, i),
			card_id: fields.columnId,
			user_ids: fields.assigneeIds,
		});
		if (Object.keys(body).length === 0) {
			throw new NodeOperationError(fn.getNode(), 'Add at least one field to update', { itemIndex: i });
		}
		const response = await workelItemRequest(fn,
			'PATCH',
			requestPath`/tasks/${taskId}`,
			{},
			body,
		);
		return [flattenTask(response)];
	}

	if (operation === 'getAll') {
		const filters = fn.getNodeParameter('filters', i) as IDataObject;
		const returnAll = fn.getNodeParameter('returnAll', i) as boolean;
		const limit = returnAll ? Number.POSITIVE_INFINITY : (fn.getNodeParameter('limit', i) as number);
		const status = (filters.status as string | undefined) ?? 'any';
		const titleContains =
			typeof filters.titleContains === 'string' && filters.titleContains !== ''
				? filters.titleContains.toLowerCase()
				: undefined;
		const tasks = await workelApiRequestAllItems.call(
			fn,
			requestPath`/tasks`,
			{
				project_id: filters.projectId,
				card_id: filters.columnId,
				completed: status === 'any' ? undefined : status === 'completed',
				due_after: toDate(filters.dueAfter),
				due_before: toDate(filters.dueBefore),
				updated_since: toIso(filters.updatedSince),
			},
			titleContains ? Math.max(limit === Number.POSITIVE_INFINITY ? limit : 5000, 5000) : limit,
		);
		const matched = titleContains
			? tasks.filter((task) => String(task.title).toLowerCase().includes(titleContains))
			: tasks;
		return matched.slice(0, limit).map(flattenTask);
	}

	throw new NodeOperationError(fn.getNode(), `The operation "${operation}" is not supported for "task"`, {
		itemIndex: i,
	});
}

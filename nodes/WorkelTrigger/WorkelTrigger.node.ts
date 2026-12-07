import {
	NodeConnectionTypes,
	requestPath,
	type IDataObject,
	type ILoadOptionsFunctions,
	type INodeExecutionData,
	type INodePropertyOptions,
	type INodeType,
	type INodeTypeDescription,
	type IPollFunctions,
} from 'n8n-workflow';
import { epochMs, flattenTask, workelApiRequestAllItems } from '../Workel/shared/transport';

const OVERLAP_MS = 2 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ENTRY_LOOKBACK_MS = 30 * DAY_MS;
const MAX_ITEMS_PER_POLL = 2000;
const MAX_SEEN = 5000;
const SAMPLE_SIZE = 5;

type PollState = {
	lastPollMs?: number;
	seenCompleted?: string[];
};

export class WorkelTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Workel Trigger',
		name: 'workelTrigger',
		icon: { light: 'file:../../icons/workel.svg', dark: 'file:../../icons/workel.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when tasks or time entries change in Workel',
		defaults: {
			name: 'Workel Trigger',
		},
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'workelApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Trigger On',
				name: 'event',
				type: 'options',
				required: true,
				default: 'taskCreated',
				options: [
					{
						name: 'Task Completed',
						value: 'taskCompleted',
						description: 'A task is marked complete (moved to a done column)',
					},
					{ name: 'Task Created', value: 'taskCreated', description: 'A new task is created' },
					{
						name: 'Task Updated',
						value: 'taskUpdated',
						description: 'A task is created or any of its fields change',
					},
					{
						name: 'Time Entry Logged',
						value: 'timeEntryLogged',
						description: 'Time is logged on a task, or a running timer is stopped',
					},
				],
			},
			{
				displayName: 'Project Name or ID',
				name: 'projectId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getProjects' },
				default: '',
				description:
					'Leave empty to watch every project. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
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
		},
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const event = this.getNodeParameter('event') as string;
		const projectId = (this.getNodeParameter('projectId', '') as string) || undefined;
		const state = this.getWorkflowStaticData('node') as PollState;
		const now = Date.now();
		const isManual = this.getMode() === 'manual';

		if (isManual) {
			const sample = await fetchSample(this, event, projectId);
			return sample.length > 0 ? [this.helpers.returnJsonArray(sample)] : null;
		}

		if (state.lastPollMs === undefined) {
			state.lastPollMs = now;
			if (event === 'taskCompleted') {
				const completed = await workelApiRequestAllItems.call(
					this,
					requestPath`/tasks`,
					{ project_id: projectId, completed: true },
					MAX_SEEN,
				);
				state.seenCompleted = completed.map((task) => String(task.id));
			}
			return null;
		}

		const since = state.lastPollMs;
		const results = await fetchSince(this, event, projectId, since, state);
		state.lastPollMs = Math.max(now, ...results.map((item) => itemEpoch(event, item)));

		return results.length > 0 ? [this.helpers.returnJsonArray(results)] : null;
	}
}

async function fetchTasksUpdatedSince(
	fn: IPollFunctions,
	projectId: string | undefined,
	sinceMs: number,
	completed?: boolean,
): Promise<IDataObject[]> {
	return workelApiRequestAllItems.call(
		fn,
		requestPath`/tasks`,
		{
			project_id: projectId,
			completed,
			updated_since: new Date(Math.max(0, sinceMs - OVERLAP_MS)).toISOString(),
		},
		MAX_ITEMS_PER_POLL,
	);
}

async function fetchTimeEntries(
	fn: IPollFunctions,
	projectId: string | undefined,
	fromMs: number,
	limit: number,
): Promise<IDataObject[]> {
	const now = Date.now();
	return workelApiRequestAllItems.call(
		fn,
		requestPath`/time-entries`,
		{
			project_id: projectId,
			from: new Date(fromMs - TIME_ENTRY_LOOKBACK_MS).toISOString(),
			to: new Date(now + DAY_MS).toISOString(),
		},
		limit,
	);
}

function itemEpoch(event: string, item: IDataObject): number {
	if (event === 'taskCreated') return epochMs(item.created_at) || 0;
	if (event === 'taskUpdated') return epochMs(item.updated_at) || 0;
	if (event === 'timeEntryLogged') return timeEntryEpoch(item);
	return 0;
}

function timeEntryEpoch(entry: IDataObject): number {
	return Math.max(epochMs(entry.created_at) || 0, epochMs(entry.ended_at) || 0);
}

async function fetchSince(
	fn: IPollFunctions,
	event: string,
	projectId: string | undefined,
	since: number,
	state: PollState,
): Promise<IDataObject[]> {
	if (event === 'taskCreated') {
		const tasks = await fetchTasksUpdatedSince(fn, projectId, since);
		return tasks.filter((task) => epochMs(task.created_at) > since).map(flattenTask);
	}

	if (event === 'taskUpdated') {
		const tasks = await fetchTasksUpdatedSince(fn, projectId, since);
		return tasks.filter((task) => epochMs(task.updated_at) > since).map(flattenTask);
	}

	if (event === 'taskCompleted') {
		const tasks = await fetchTasksUpdatedSince(fn, projectId, since, true);
		const seenList = state.seenCompleted ?? [];
		const seen = new Set(seenList);
		const fresh = tasks.filter((task) => !seen.has(String(task.id)));
		state.seenCompleted = [...seenList, ...fresh.map((task) => String(task.id))].slice(-MAX_SEEN);
		return fresh.map(flattenTask);
	}

	const entries = await fetchTimeEntries(fn, projectId, since, MAX_ITEMS_PER_POLL);
	return entries.filter((entry) => entry.running !== true && timeEntryEpoch(entry) > since);
}

async function fetchSample(
	fn: IPollFunctions,
	event: string,
	projectId: string | undefined,
): Promise<IDataObject[]> {
	if (event === 'timeEntryLogged') {
		const entries = await fetchTimeEntries(fn, projectId, Date.now(), SAMPLE_SIZE);
		return entries.filter((entry) => entry.running !== true);
	}
	const tasks = await workelApiRequestAllItems.call(
		fn,
		requestPath`/tasks`,
		{ project_id: projectId, completed: event === 'taskCompleted' ? true : undefined },
		SAMPLE_SIZE,
	);
	return tasks.map(flattenTask);
}

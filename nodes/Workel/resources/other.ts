import type { INodeProperties } from 'n8n-workflow';

const returnAllAndLimit = (resource: string): INodeProperties[] => [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: { show: { resource: [resource], operation: ['getAll'] } },
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		displayOptions: { show: { resource: [resource], operation: ['getAll'], returnAll: [false] } },
		description: 'Max number of results to return',
	},
];

export const taskCommentDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['taskComment'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Add a comment to a task',
				action: 'Create a task comment',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many comments on a task',
				action: 'Get many task comments',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Task ID',
		name: 'taskId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['taskComment'] } },
	},
	{
		displayName: 'Comment',
		name: 'body',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		displayOptions: { show: { resource: ['taskComment'], operation: ['create'] } },
		description: 'Plain text. @-mentions are not supported.',
	},
	...returnAllAndLimit('taskComment'),
];

export const taskAttachmentDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['taskAttachment'] } },
		options: [
			{
				name: 'Upload',
				value: 'upload',
				description: 'Attach a file to a task',
				action: 'Upload a task attachment',
			},
		],
		default: 'upload',
	},
	{
		displayName: 'Task ID',
		name: 'taskId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['taskAttachment'] } },
	},
	{
		displayName: 'Input Binary Field',
		name: 'binaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		displayOptions: { show: { resource: ['taskAttachment'] } },
		hint: 'The name of the input binary field containing the file to upload',
	},
];

export const eventDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['event'] } },
		options: [
			{ name: 'Create', value: 'create', description: 'Create a calendar event', action: 'Create an event' },
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many calendar events',
				action: 'Get many events',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['event'], operation: ['create'] } },
	},
	{
		displayName: 'Date',
		name: 'date',
		type: 'dateTime',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['event'], operation: ['create'] } },
		description: 'Only the date part is used',
	},
	{
		displayName: 'Start Time',
		name: 'startTime',
		type: 'string',
		required: true,
		default: '09:00',
		displayOptions: { show: { resource: ['event'], operation: ['create'] } },
		description: '24-hour time (HH:mm)',
	},
	{
		displayName: 'End Time',
		name: 'endTime',
		type: 'string',
		required: true,
		default: '10:00',
		displayOptions: { show: { resource: ['event'], operation: ['create'] } },
		description: '24-hour time (HH:mm), after the start time',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['event'], operation: ['create'] } },
		options: [
			{
				displayName: 'Color',
				name: 'color',
				type: 'color',
				default: '',
			},
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			{
				displayName: 'Invited Member Names or IDs',
				name: 'invitedUserIds',
				type: 'multiOptions',
				typeOptions: { loadOptionsMethod: 'getMembers' },
				default: [],
				description:
					'Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},
			{
				displayName: 'Location',
				name: 'location',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Meeting Link',
				name: 'meetLink',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Project Name or ID',
				name: 'projectId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getProjects' },
				default: '',
				description:
					'Leave empty for a workspace-wide event. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Reminder (Minutes Before)',
				name: 'reminderMinutesBefore',
				type: 'number',
				typeOptions: { minValue: 0 },
				default: 15,
			},
			{
				displayName: 'Repeat',
				name: 'repeat',
				type: 'options',
				options: [
					{ name: 'Daily', value: 'daily' },
					{ name: 'Does Not Repeat', value: 'none' },
					{ name: 'Monthly', value: 'monthly' },
					{ name: 'Weekly', value: 'weekly' },
					{ name: 'Yearly', value: 'yearly' },
				],
				default: 'none',
			},
			{
				displayName: 'Repeat Every',
				name: 'repeatInterval',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1,
				description: 'Number of days, weeks, months or years between repeats',
			},
			{
				displayName: 'Time Zone',
				name: 'timezone',
				type: 'string',
				default: '',
				placeholder: 'America/New_York',
			},
		],
	},
	...returnAllAndLimit('event'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['event'], operation: ['getAll'] } },
		options: [
			{ displayName: 'From', name: 'from', type: 'dateTime', default: '' },
			{ displayName: 'To', name: 'to', type: 'dateTime', default: '' },
		],
	},
];

export const timeEntryDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['timeEntry'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Log time spent on a task',
				action: 'Create a time entry',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many time entries',
				action: 'Get many time entries',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Task ID',
		name: 'taskId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['timeEntry'], operation: ['create'] } },
	},
	{
		displayName: 'Duration (Minutes)',
		name: 'durationMinutes',
		type: 'number',
		typeOptions: { minValue: 1 },
		required: true,
		default: 30,
		displayOptions: { show: { resource: ['timeEntry'], operation: ['create'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: ['timeEntry'], operation: ['create'] } },
		options: [
			{
				displayName: 'Billable',
				name: 'billable',
				type: 'boolean',
				default: false,
				description: 'Whether the time is billable',
			},
			{ displayName: 'Note', name: 'note', type: 'string', default: '' },
			{
				displayName: 'Started At',
				name: 'startedAt',
				type: 'dateTime',
				default: '',
				description: 'When the work started. Defaults to ending now.',
			},
		],
	},
	...returnAllAndLimit('timeEntry'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['timeEntry'], operation: ['getAll'] } },
		options: [
			{ displayName: 'From', name: 'from', type: 'dateTime', default: '', description: 'Inclusive' },
			{
				displayName: 'Project Name or ID',
				name: 'projectId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getProjects' },
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},
			{ displayName: 'Task ID', name: 'taskId', type: 'string', default: '' },
			{ displayName: 'To', name: 'to', type: 'dateTime', default: '', description: 'Exclusive' },
			{ displayName: 'User ID', name: 'userId', type: 'string', default: '' },
		],
	},
];

export const projectDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['project'] } },
		options: [
			{ name: 'Get', value: 'get', description: 'Get a project', action: 'Get a project' },
			{
				name: 'Get Columns',
				value: 'getColumns',
				description: "Get a project's board columns",
				action: 'Get project columns',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many projects',
				action: 'Get many projects',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Project Name or ID',
		name: 'projectId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getProjects' },
		required: true,
		default: '',
		displayOptions: { show: { resource: ['project'], operation: ['get', 'getColumns'] } },
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	...returnAllAndLimit('project'),
];

export const memberDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['member'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many workspace members',
				action: 'Get many members',
			},
		],
		default: 'getAll',
	},
	...returnAllAndLimit('member'),
];

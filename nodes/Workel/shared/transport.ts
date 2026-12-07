import { randomUUID } from 'crypto';
import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IPollFunctions,
	RequestPath,
	WithRequestTarget,
} from 'n8n-workflow';
import { requestUrl } from 'n8n-workflow';

type WorkelContext = IExecuteFunctions | ILoadOptionsFunctions | IPollFunctions;

type WorkelPage = {
	data: IDataObject[];
	meta?: { next_cursor?: string | null };
};

const MAX_PAGE_SIZE = 100;

export async function workelApiRequest(
	this: WorkelContext,
	method: IHttpRequestMethods,
	path: RequestPath,
	qs: IDataObject = {},
	body?: IDataObject | FormData,
): Promise<IDataObject> {
	const headers: IDataObject = { Accept: 'application/json' };
	if (method === 'POST') {
		headers['Idempotency-Key'] = randomUUID();
	}

	const options: WithRequestTarget<IHttpRequestOptions> = {
		method,
		url: requestUrl`https://api.workel.com/api/public/v1${path}`,
		qs: removeEmpty(qs),
		headers,
		json: true,
	};
	if (body !== undefined) {
		options.body = body;
	}

	return (await this.helpers.httpRequestWithAuthentication.call(this, 'workelApi', options)) as IDataObject;
}

export async function workelItemRequest(
	fn: WorkelContext,
	method: IHttpRequestMethods,
	path: RequestPath,
	qs: IDataObject = {},
	body?: IDataObject | FormData,
): Promise<IDataObject> {
	const response = await workelApiRequest.call(fn, method, path, qs, body);
	return (response.data ?? {}) as IDataObject;
}

export async function workelApiRequestAllItems(
	this: WorkelContext,
	path: RequestPath,
	qs: IDataObject = {},
	limit = Number.POSITIVE_INFINITY,
): Promise<IDataObject[]> {
	const items: IDataObject[] = [];
	let cursor: string | null | undefined;

	do {
		const page = await workelApiRequest.call(this, 'GET', path, {
			...qs,
			limit: Math.min(MAX_PAGE_SIZE, Math.max(1, limit - items.length)),
			cursor: cursor ?? undefined,
		});
		const typedPage = page as unknown as WorkelPage;
		items.push(...typedPage.data);
		cursor = typedPage.meta?.next_cursor;
	} while (cursor && items.length < limit);

	return items.slice(0, limit);
}

export function removeEmpty(values: IDataObject): IDataObject {
	const result: IDataObject = {};
	for (const [key, value] of Object.entries(values)) {
		if (value === undefined || value === null || value === '') continue;
		if (Array.isArray(value) && value.length === 0) continue;
		result[key] = value;
	}
	return result;
}

export function flattenTask(task: IDataObject): IDataObject {
	const { card, ...rest } = task;
	const column = (card ?? null) as IDataObject | null;
	return {
		...rest,
		column_id: column?.id ?? null,
		column_name: column?.name ?? null,
		column_is_done: column?.is_done ?? null,
	};
}

export function epochMs(value: unknown): number {
	if (typeof value !== 'string' || value === '') return NaN;
	return Date.parse(value);
}

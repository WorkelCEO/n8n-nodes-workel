import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class WorkelApi implements ICredentialType {
	name = 'workelApi';

	displayName = 'Workel API';

	icon: Icon = { light: 'file:../icons/workel.svg', dark: 'file:../icons/workel.dark.svg' };

	documentationUrl = 'https://github.com/WorkelCEO/n8n-nodes-workel?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Create a key in Workel under Settings → Developers. A key belongs to one workspace and only has the scopes you grant it.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.workel.com/api/public/v1',
			url: '/me',
			method: 'GET',
		},
	};
}

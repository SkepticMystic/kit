const USERS = new Map([
	['s3cr3t-session', { id: 'u_1', name: 'Ada Lovelace', email: 'ada@example.com', roles: ['admin', 'agent'], org: 'acme' }],
	['other-session', { id: 'u_2', name: 'Alan Turing', email: 'alan@example.com', roles: ['agent'], org: 'acme' }]
]);

/** @param {string | undefined} sid */
export function find_user(sid) {
	return (sid && USERS.get(sid)) || null;
}

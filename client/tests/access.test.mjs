import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './load-typescript.mjs';

const {
    canAccessAdminRoute,
    filterAdminNavigation,
    getAdminHomeRoute,
    getAuthenticatedHomeRoute,
    isAdminRole,
    resolveAdminDestination,
    resolveAuthenticatedDestination,
    safeInternalPath,
} = await loadTypeScript('../src/lib/access.ts');

const editorRoutes = [
    '/admin/articles',
    '/admin/packages',
    '/admin/projects',
    '/admin/promos',
];

const deniedRoutes = [
    '/admin',
    '/admin/dashboard',
    '/admin/orders',
    '/admin/orders/42',
    '/admin/leads',
    '/admin/clients',
    '/admin/hosting',
    '/admin/settings',
    '/admin/logs',
    '/admin/whatsapp',
    '/admin/requests',
    '/admin/login',
];

test('EDITOR can access only content-manager routes and their children', () => {
    for (const route of editorRoutes) {
        assert.equal(canAccessAdminRoute('EDITOR', route), true, route);
        assert.equal(canAccessAdminRoute('EDITOR', `${route}/42?edit=true`), true, `${route} child`);
        assert.equal(canAccessAdminRoute('EDITOR', `${route}/`), true, `${route} trailing slash`);
    }

    for (const route of deniedRoutes) {
        assert.equal(canAccessAdminRoute('EDITOR', route), false, route);
    }

    assert.equal(canAccessAdminRoute('EDITOR', '/admin/articles-archive'), false);
    assert.equal(canAccessAdminRoute('EDITOR', '/admin/projects/../orders'), false);
    assert.equal(canAccessAdminRoute('EDITOR', '/administrator/projects'), false);
});

test('SUPERADMIN retains full admin access while other roles fail closed', () => {
    for (const route of [...editorRoutes, ...deniedRoutes]) {
        assert.equal(canAccessAdminRoute('SUPERADMIN', route), true, route);
    }

    assert.equal(canAccessAdminRoute('CLIENT', '/admin/articles'), false);
    assert.equal(canAccessAdminRoute(undefined, '/admin/articles'), false);
    assert.equal(canAccessAdminRoute('UNKNOWN', '/admin/dashboard'), false);
    assert.equal(isAdminRole('EDITOR'), true);
    assert.equal(isAdminRole('SUPERADMIN'), true);
    assert.equal(isAdminRole('CLIENT'), false);
});

test('role home routes distinguish content managers from superadmins', () => {
    assert.equal(getAdminHomeRoute('EDITOR'), '/admin/articles');
    assert.equal(getAdminHomeRoute('SUPERADMIN'), '/admin/dashboard');
    assert.equal(getAuthenticatedHomeRoute('EDITOR', '/id/client/dashboard'), '/admin/articles');
    assert.equal(getAuthenticatedHomeRoute('CLIENT', '/id/client/dashboard'), '/id/client/dashboard');
});

test('admin post-auth destinations reject denied routes and open redirects', () => {
    assert.equal(resolveAdminDestination('EDITOR', '/admin/dashboard'), '/admin/articles');
    assert.equal(resolveAdminDestination('EDITOR', '/admin/projects/42?edit=true'), '/admin/projects/42?edit=true');
    assert.equal(resolveAdminDestination('EDITOR', '/admin'), '/admin/articles');
    assert.equal(resolveAdminDestination('SUPERADMIN', '/admin/orders/42'), '/admin/orders/42');
    assert.equal(resolveAdminDestination('SUPERADMIN', '/admin/login'), '/admin/dashboard');
    assert.equal(resolveAdminDestination('EDITOR', 'https://evil.example/admin/articles'), '/admin/articles');
    assert.equal(resolveAdminDestination('EDITOR', '//evil.example/admin/articles'), '/admin/articles');
    assert.equal(resolveAdminDestination('EDITOR', '/\\evil.example/admin/articles'), '/admin/articles');
});

test('client destinations preserve portal behavior without crossing into admin', () => {
    assert.equal(
        resolveAuthenticatedDestination('CLIENT', '/id/orders/42', '/id/client/dashboard'),
        '/id/orders/42'
    );
    assert.equal(
        resolveAuthenticatedDestination('CLIENT', '/admin/articles', '/id/client/dashboard'),
        '/id/client/dashboard'
    );
    assert.equal(
        resolveAuthenticatedDestination('CLIENT', '/id/client/login', '/id/client/dashboard'),
        '/id/client/dashboard'
    );
    assert.equal(
        resolveAuthenticatedDestination('EDITOR', '/admin/packages', '/id/client/dashboard'),
        '/admin/packages'
    );
    assert.equal(
        resolveAuthenticatedDestination('EDITOR', '/admin/orders', '/id/client/dashboard'),
        '/admin/articles'
    );
    assert.equal(
        resolveAuthenticatedDestination('UNKNOWN', '/id/client/dashboard', '/id/client/dashboard'),
        '/id/client/dashboard'
    );
});

test('safe internal paths reject external and backslash variants', () => {
    assert.equal(safeInternalPath('/admin/articles?tab=drafts#latest'), '/admin/articles?tab=drafts#latest');
    assert.equal(safeInternalPath('//evil.example/admin/articles'), null);
    assert.equal(safeInternalPath('https://evil.example/admin/articles'), null);
    assert.equal(safeInternalPath('/\\evil.example/admin/articles'), null);
});

test('navigation filtering exposes exactly the editor content sections', () => {
    const navigation = [
        { href: '/admin/dashboard', name: 'Dashboard' },
        { href: '/admin/orders', name: 'Orders' },
        ...editorRoutes.map((href) => ({ href, name: href })),
        { href: '/admin/settings', name: 'Settings' },
    ];

    assert.deepEqual(
        filterAdminNavigation('EDITOR', navigation).map((item) => item.href),
        editorRoutes
    );
    assert.deepEqual(filterAdminNavigation('SUPERADMIN', navigation), navigation);
    assert.deepEqual(filterAdminNavigation('CLIENT', navigation), []);
});

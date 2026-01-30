<script lang="ts">
	import { page } from '$app/stores';
	import { Button } from '$lib/components/ui/button';

	let { data, children } = $props();

	const navItems = [
		{ href: '/admin', label: 'Dashboard', icon: 'home' },
		{ href: '/admin/users', label: 'Users', icon: 'users' },
		{ href: '/admin/clients', label: 'Clients', icon: 'key' },
		{ href: '/admin/apikeys', label: 'API Keys', icon: 'lock' },
		{ href: '/admin/settings', label: 'Settings', icon: 'settings' }
	];

	function isActive(href: string): boolean {
		if (href === '/admin') {
			return $page.url.pathname === '/admin';
		}
		return $page.url.pathname.startsWith(href);
	}
</script>

{#if $page.url.pathname === '/admin/login'}
	{@render children()}
{:else}
	<div class="min-h-screen flex">
		<aside class="w-64 bg-card border-r">
			<div class="p-6">
				<h1 class="text-xl font-bold">Nostr OIDC</h1>
				<p class="text-sm text-muted-foreground">Admin Panel</p>
			</div>

			<nav class="px-4 space-y-1">
				{#each navItems as item}
					<a
						href={item.href}
						class="flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors {isActive(item.href)
							? 'bg-primary text-primary-foreground'
							: 'hover:bg-muted'}"
					>
						{item.label}
					</a>
				{/each}
			</nav>

			<div class="absolute bottom-0 left-0 w-64 p-4 border-t">
				<div class="text-sm text-muted-foreground mb-2">
					{#if data.user}
						{data.user.npubHex?.substring(0, 8)}...
					{/if}
				</div>
				<form method="POST" action="/admin/login?/logout">
					<Button variant="outline" size="sm" class="w-full">
						Logout
					</Button>
				</form>
			</div>
		</aside>

		<main class="flex-1 p-8">
			{@render children()}
		</main>
	</div>
{/if}

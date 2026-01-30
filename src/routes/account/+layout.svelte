<script lang="ts">
	import { Button } from '$lib/components/ui/button';

	let { children, data } = $props();
</script>

{#if data.user}
	<div class="min-h-screen bg-background">
		<header class="border-b">
			<div class="container mx-auto px-4 py-4 flex items-center justify-between">
				<div class="flex items-center gap-4">
					<a href="/" class="text-xl font-bold">Nostr OIDC</a>
					<span class="text-muted-foreground">/</span>
					<span class="text-muted-foreground">Account</span>
				</div>
				<div class="flex items-center gap-4">
					<span class="text-sm text-muted-foreground font-mono">
						{data.user.npubHex.slice(0, 8)}...{data.user.npubHex.slice(-8)}
					</span>
					<form method="POST" action="/account/login?/logout">
						<Button variant="outline" size="sm" type="submit">Logout</Button>
					</form>
				</div>
			</div>
		</header>
		<main class="container mx-auto px-4 py-8">
			{@render children()}
		</main>
	</div>
{:else}
	{@render children()}
{/if}

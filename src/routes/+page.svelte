<script lang="ts">
	import { page } from '$app/stores';
	import { Button } from '$lib/components/ui/button';
	import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '$lib/components/ui/card';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	const deleted = $derived($page.url.searchParams.get('deleted') === 'true');
</script>

<div class="container mx-auto p-8">
	<Card class="max-w-md mx-auto">
		<CardHeader>
			<CardTitle>Nostr OIDC</CardTitle>
			<CardDescription>OpenID Connect Provider with Nostr Authentication</CardDescription>
		</CardHeader>
		<CardContent class="flex flex-col gap-3">
			{#if deleted}
				<Alert class="mb-2">
					<AlertDescription>Your account has been deleted successfully.</AlertDescription>
				</Alert>
			{/if}
			<Button href="/account">My Account</Button>
			<Button href="/admin" variant="outline">Admin Panel</Button>
		</CardContent>
	</Card>
</div>

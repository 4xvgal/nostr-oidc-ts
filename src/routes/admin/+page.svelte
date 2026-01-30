<script lang="ts">
	import { Card, CardHeader, CardTitle, CardContent } from '$lib/components/ui/card';

	let { data } = $props();
</script>

<svelte:head>
	<title>Dashboard - Admin</title>
</svelte:head>

<div class="space-y-6">
	<h1 class="text-3xl font-bold">Dashboard</h1>

	<div class="grid grid-cols-1 md:grid-cols-3 gap-6">
		<Card>
			<CardHeader>
				<CardTitle>Users</CardTitle>
			</CardHeader>
			<CardContent>
				<p class="text-2xl font-bold">{data.stats?.users ?? 0}</p>
				<p class="text-sm text-muted-foreground">Total registered users</p>
			</CardContent>
		</Card>

		<Card>
			<CardHeader>
				<CardTitle>Clients</CardTitle>
			</CardHeader>
			<CardContent>
				<p class="text-2xl font-bold">{data.stats?.clients ?? 0}</p>
				<p class="text-sm text-muted-foreground">OAuth clients</p>
			</CardContent>
		</Card>

		<Card>
			<CardHeader>
				<CardTitle>API Keys</CardTitle>
			</CardHeader>
			<CardContent>
				<p class="text-2xl font-bold">{data.stats?.apiKeys ?? 0}</p>
				<p class="text-sm text-muted-foreground">Active API keys</p>
			</CardContent>
		</Card>
	</div>
</div>

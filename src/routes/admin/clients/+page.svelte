<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '$lib/components/ui/table';

	let { data } = $props();
</script>

<svelte:head>
	<title>Clients - Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex justify-between items-center">
		<h1 class="text-3xl font-bold">OAuth Clients</h1>
		<Button href="/admin/clients/new">Add Client</Button>
	</div>

	<Table>
		<TableHeader>
			<TableRow>
				<TableHead>Client ID</TableHead>
				<TableHead>Application Type</TableHead>
				<TableHead>Redirect URIs</TableHead>
				<TableHead>Actions</TableHead>
			</TableRow>
		</TableHeader>
		<TableBody>
			{#each data.clients as client}
				<TableRow>
					<TableCell class="font-mono text-sm">{client.id}</TableCell>
					<TableCell>{client.applicationType}</TableCell>
					<TableCell class="text-sm">
						{#each client.redirectUris || [] as uri}
							<div class="truncate max-w-xs">{uri}</div>
						{/each}
					</TableCell>
					<TableCell>
						<Button variant="outline" size="sm" href="/admin/clients/{client.id}">Edit</Button>
					</TableCell>
				</TableRow>
			{:else}
				<TableRow>
					<TableCell colspan={4} class="text-center text-muted-foreground">
						No clients found
					</TableCell>
				</TableRow>
			{/each}
		</TableBody>
	</Table>
</div>

<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '$lib/components/ui/table';
	import { Card, CardHeader, CardTitle, CardContent } from '$lib/components/ui/card';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	let { data, form } = $props();

	let showCreateForm = $state(false);
</script>

<svelte:head>
	<title>API Keys - Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex justify-between items-center">
		<h1 class="text-3xl font-bold">API Keys</h1>
		<Button onclick={() => showCreateForm = !showCreateForm}>
			{showCreateForm ? 'Cancel' : 'Create API Key'}
		</Button>
	</div>

	{#if showCreateForm}
		<Card>
			<CardHeader>
				<CardTitle>Create New API Key</CardTitle>
			</CardHeader>
			<CardContent>
				<form method="POST" action="?/create" class="space-y-4">
					<div class="space-y-2">
						<Label for="label">Label</Label>
						<Input
							id="label"
							name="label"
							placeholder="e.g., Production API"
							required
						/>
					</div>
					<Button type="submit">Create</Button>
				</form>
			</CardContent>
		</Card>
	{/if}

	{#if form?.fullKey}
		<Alert>
			<AlertDescription>
				<strong>New API Key (save this, shown only once):</strong>
				<code class="block mt-2 p-2 bg-muted rounded font-mono text-sm break-all">
					{form.fullKey}
				</code>
			</AlertDescription>
		</Alert>
	{/if}

	{#if form?.error}
		<Alert variant="destructive">
			<AlertDescription>{form.error}</AlertDescription>
		</Alert>
	{/if}

	<Card>
		<CardContent class="pt-6">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Label</TableHead>
						<TableHead>Key Prefix</TableHead>
						<TableHead>Created</TableHead>
						<TableHead>Last Used</TableHead>
						<TableHead>Status</TableHead>
						<TableHead>Actions</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each data.apiKeys as key}
						<TableRow>
							<TableCell>{key.label}</TableCell>
							<TableCell class="font-mono text-sm">{key.keyPrefix}...</TableCell>
							<TableCell class="text-sm">
								{key.createdAt ? new Date(key.createdAt).toLocaleDateString() : '-'}
							</TableCell>
							<TableCell class="text-sm">
								{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleDateString() : 'Never'}
							</TableCell>
							<TableCell>
								{#if key.isActive}
									<span class="px-2 py-1 bg-green-100 text-green-800 rounded text-xs">Active</span>
								{:else}
									<span class="px-2 py-1 bg-red-100 text-red-800 rounded text-xs">Inactive</span>
								{/if}
							</TableCell>
							<TableCell>
								<form method="POST" action="?/delete" class="inline">
									<input type="hidden" name="id" value={key.id} />
									<Button variant="destructive" size="sm" type="submit">Delete</Button>
								</form>
							</TableCell>
						</TableRow>
					{:else}
						<TableRow>
							<TableCell colspan={6} class="text-center text-muted-foreground">
								No API keys found
							</TableCell>
						</TableRow>
					{/each}
				</TableBody>
			</Table>
		</CardContent>
	</Card>
</div>

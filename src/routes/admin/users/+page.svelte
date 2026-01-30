<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '$lib/components/ui/table';

	let { data } = $props();
</script>

<svelte:head>
	<title>Users - Admin</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex justify-between items-center">
		<h1 class="text-3xl font-bold">Users</h1>
		<Button href="/admin/users/new">Add User</Button>
	</div>

	<Table>
		<TableHeader>
			<TableRow>
				<TableHead>ID</TableHead>
				<TableHead>Npub</TableHead>
				<TableHead>Language</TableHead>
				<TableHead>Admin</TableHead>
				<TableHead>Active</TableHead>
				<TableHead>Actions</TableHead>
			</TableRow>
		</TableHeader>
		<TableBody>
			{#each data.users as user}
				<TableRow>
					<TableCell class="font-mono text-sm">{user.id.substring(0, 8)}...</TableCell>
					<TableCell class="font-mono text-sm">{user.npubHex.substring(0, 16)}...</TableCell>
					<TableCell>{user.preferredLanguage}</TableCell>
					<TableCell>
						{#if user.isAdmin}
							<span class="px-2 py-1 bg-primary text-primary-foreground rounded text-xs">Admin</span>
						{:else}
							<span class="text-muted-foreground">-</span>
						{/if}
					</TableCell>
					<TableCell>
						{#if user.active}
							<span class="px-2 py-1 bg-green-100 text-green-800 rounded text-xs">Active</span>
						{:else}
							<span class="px-2 py-1 bg-red-100 text-red-800 rounded text-xs">Inactive</span>
						{/if}
					</TableCell>
					<TableCell>
						<Button variant="outline" size="sm" href="/admin/users/{user.id}">Edit</Button>
					</TableCell>
				</TableRow>
			{:else}
				<TableRow>
					<TableCell colspan={6} class="text-center text-muted-foreground">
						No users found
					</TableCell>
				</TableRow>
			{/each}
		</TableBody>
	</Table>
</div>

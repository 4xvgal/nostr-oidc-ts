<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '$lib/components/ui/card';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Edit User - Admin</title>
</svelte:head>

<div class="max-w-2xl">
	<Card>
		<CardHeader>
			<CardTitle>Edit User</CardTitle>
		</CardHeader>

		<form method="POST" action="?/update">
			<CardContent class="space-y-4">
				{#if form?.error}
					<Alert variant="destructive">
						<AlertDescription>{form.error}</AlertDescription>
					</Alert>
				{/if}

				{#if form?.success}
					<Alert>
						<AlertDescription>User updated successfully</AlertDescription>
					</Alert>
				{/if}

				<div class="space-y-2">
					<Label>ID</Label>
					<Input value={data.user.id} disabled />
				</div>

				<div class="space-y-2">
					<Label>Npub (hex)</Label>
					<Input value={data.user.npubHex} disabled class="font-mono text-sm" />
				</div>

				<div class="space-y-2">
					<Label for="preferredLanguage">Preferred Language</Label>
					<select
						id="preferredLanguage"
						name="preferredLanguage"
						class="w-full h-10 px-3 rounded-md border border-input bg-background"
						value={data.user.preferredLanguage}
					>
						<option value="en">English</option>
						<option value="ko">Korean</option>
						<option value="ja">Japanese</option>
					</select>
				</div>

				<div class="flex items-center gap-2">
					<input
						type="checkbox"
						id="isAdmin"
						name="isAdmin"
						class="rounded"
						checked={data.user.isAdmin}
					/>
					<Label for="isAdmin">Admin User</Label>
				</div>

				<div class="flex items-center gap-2">
					<input
						type="checkbox"
						id="active"
						name="active"
						class="rounded"
						checked={data.user.active}
					/>
					<Label for="active">Active</Label>
				</div>
			</CardContent>

			<CardFooter class="flex gap-2">
				<Button type="submit">Save Changes</Button>
				<Button variant="outline" href="/admin/users">Cancel</Button>
			</CardFooter>
		</form>

		<form method="POST" action="?/delete" class="px-6 pb-6">
			<Button variant="destructive" type="submit">Delete User</Button>
		</form>
	</Card>
</div>

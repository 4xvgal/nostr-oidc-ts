<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '$lib/components/ui/card';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	let { form } = $props();
</script>

<svelte:head>
	<title>New User - Admin</title>
</svelte:head>

<div class="max-w-2xl">
	<Card>
		<CardHeader>
			<CardTitle>Create New User</CardTitle>
		</CardHeader>

		<form method="POST">
			<CardContent class="space-y-4">
				{#if form?.error}
					<Alert variant="destructive">
						<AlertDescription>{form.error}</AlertDescription>
					</Alert>
				{/if}

				<div class="space-y-2">
					<Label for="npub">Public Key</Label>
					<Input
						id="npub"
						name="npub"
						placeholder="npub1... or 64-char hex"
						required
					/>
					<p class="text-sm text-muted-foreground">
						Enter npub (npub1...) or hex format (64 characters)
					</p>
				</div>

				<div class="space-y-2">
					<Label for="preferredLanguage">Preferred Language</Label>
					<select
						id="preferredLanguage"
						name="preferredLanguage"
						class="w-full h-10 px-3 rounded-md border border-input bg-background"
					>
						<option value="en">English</option>
						<option value="ko">Korean</option>
						<option value="ja">Japanese</option>
					</select>
				</div>

				<div class="flex items-center gap-2">
					<input type="checkbox" id="isAdmin" name="isAdmin" class="rounded" />
					<Label for="isAdmin">Admin User</Label>
				</div>
			</CardContent>

			<CardFooter class="flex gap-2">
				<Button type="submit">Create User</Button>
				<Button variant="outline" href="/admin/users">Cancel</Button>
			</CardFooter>
		</form>
	</Card>
</div>

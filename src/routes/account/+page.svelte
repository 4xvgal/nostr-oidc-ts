<script lang="ts">
	import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';
	import { Label } from '$lib/components/ui/label';
	import * as Select from '$lib/components/ui/select';
	import { nip19 } from 'nostr-tools';

	let { data, form } = $props();

	let showDeleteConfirm = $state(false);
	let deleteConfirmText = $state('');

	const npubBech32 = $derived(() => {
		try {
			return nip19.npubEncode(data.profile.npubHex);
		} catch {
			return data.profile.npubHex;
		}
	});

	const languages = [
		{ value: 'en', label: 'English' },
		{ value: 'ko', label: '한국어' },
		{ value: 'ja', label: '日本語' },
		{ value: 'zh', label: '中文' }
	];

	function formatDate(isoString: string | null) {
		if (!isoString) return 'Unknown';
		return new Date(isoString).toLocaleDateString(undefined, {
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		});
	}
</script>

<svelte:head>
	<title>My Account - Nostr OIDC</title>
</svelte:head>

<div class="max-w-2xl mx-auto space-y-6">
	<h1 class="text-3xl font-bold">My Account</h1>

	{#if form?.success}
		<Alert>
			<AlertDescription>{form.message}</AlertDescription>
		</Alert>
	{/if}

	{#if form?.error}
		<Alert variant="destructive">
			<AlertDescription>{form.error}</AlertDescription>
		</Alert>
	{/if}

	<Card>
		<CardHeader>
			<CardTitle>Profile Information</CardTitle>
			<CardDescription>Your Nostr identity and account details</CardDescription>
		</CardHeader>
		<CardContent class="space-y-4">
			<div class="space-y-2">
				<Label>Nostr Public Key (npub)</Label>
				<p class="text-sm font-mono bg-muted p-2 rounded break-all">
					{npubBech32()}
				</p>
			</div>

			<div class="space-y-2">
				<Label>Public Key (hex)</Label>
				<p class="text-sm font-mono bg-muted p-2 rounded break-all">
					{data.profile.npubHex}
				</p>
			</div>

			<div class="grid grid-cols-2 gap-4">
				<div class="space-y-2">
					<Label>Account Status</Label>
					<p class="text-sm">
						{#if data.profile.active}
							<span class="text-green-600">Active</span>
						{:else}
							<span class="text-red-600">Disabled</span>
						{/if}
					</p>
				</div>

				<div class="space-y-2">
					<Label>Role</Label>
					<p class="text-sm">
						{#if data.profile.isAdmin}
							<span class="text-blue-600">Administrator</span>
						{:else}
							<span>User</span>
						{/if}
					</p>
				</div>
			</div>

			<div class="space-y-2">
				<Label>Member Since</Label>
				<p class="text-sm">{formatDate(data.profile.createdAt)}</p>
			</div>
		</CardContent>
	</Card>

	<Card>
		<CardHeader>
			<CardTitle>Preferences</CardTitle>
			<CardDescription>Update your account preferences</CardDescription>
		</CardHeader>
		<CardContent>
			<form method="POST" action="?/updateLanguage" class="space-y-4">
				<div class="space-y-2">
					<Label for="language">Preferred Language</Label>
					<select
						id="language"
						name="language"
						class="w-full p-2 border rounded bg-background"
						value={data.profile.preferredLanguage}
					>
						{#each languages as lang}
							<option value={lang.value} selected={data.profile.preferredLanguage === lang.value}>
								{lang.label}
							</option>
						{/each}
					</select>
				</div>
				<Button type="submit">Save Preferences</Button>
			</form>
		</CardContent>
	</Card>

	<Card class="border-destructive">
		<CardHeader>
			<CardTitle class="text-destructive">Danger Zone</CardTitle>
			<CardDescription>Irreversible actions</CardDescription>
		</CardHeader>
		<CardContent class="space-y-4">
			{#if !showDeleteConfirm}
				<div class="flex items-center justify-between">
					<div>
						<p class="font-medium">Delete Account</p>
						<p class="text-sm text-muted-foreground">
							Permanently delete your account and all associated data.
						</p>
					</div>
					<Button variant="destructive" onclick={() => showDeleteConfirm = true}>
						Delete Account
					</Button>
				</div>
			{:else}
				<Alert variant="destructive">
					<AlertDescription>
						This action cannot be undone. This will permanently delete your account.
					</AlertDescription>
				</Alert>
				<div class="space-y-4">
					<div class="space-y-2">
						<Label for="confirm">Type "DELETE" to confirm</Label>
						<input
							id="confirm"
							type="text"
							class="w-full p-2 border rounded bg-background"
							bind:value={deleteConfirmText}
							placeholder="DELETE"
						/>
					</div>
					<div class="flex gap-2">
						<Button variant="outline" onclick={() => { showDeleteConfirm = false; deleteConfirmText = ''; }}>
							Cancel
						</Button>
						<form method="POST" action="?/deleteAccount">
							<Button
								type="submit"
								variant="destructive"
								disabled={deleteConfirmText !== 'DELETE'}
							>
								Permanently Delete
							</Button>
						</form>
					</div>
				</div>
			{/if}
		</CardContent>
	</Card>
</div>

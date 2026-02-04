<script lang="ts">
	import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';
	import { tick } from 'svelte';

	let { data, form } = $props();

	let isLoading = $state(false);
	let eventJson = $state('');
	let clientError = $state('');
	let userCodeInput = $state('');

	async function signAndApprove() {
		if (!window.nostr) {
			clientError = 'No Nostr extension found. Please install a NIP-07 compatible extension.';
			return;
		}

		if (!data.userCode) {
			clientError = 'No user code available';
			return;
		}

		isLoading = true;
		clientError = '';

		try {
			const userCode = data.userCode;
			const event = {
				kind: 22242,
				created_at: Math.floor(Date.now() / 1000),
				tags: [
					['user_code', userCode],
					['purpose', 'device_auth'],
					['relay', window.location.origin]
				],
				content: `Authorize device with code ${userCode}`
			};

			const signedEvent = await window.nostr.signEvent(event);
			eventJson = JSON.stringify(signedEvent);

			// Wait for DOM to update with new eventJson value
			await tick();

			const formElement = document.getElementById('approve-form') as HTMLFormElement;
			formElement?.submit();
		} catch (error) {
			console.error('Signing failed:', error);
			clientError = 'Failed to sign with Nostr extension.';
			isLoading = false;
		}
	}
</script>

<svelte:head>
	<title>Device Authorization - Nostr OIDC</title>
</svelte:head>

<div class="min-h-screen flex items-center justify-center bg-background p-4">
	<Card class="w-full max-w-md">
		<CardHeader class="text-center">
			<CardTitle class="text-2xl">Device Authorization</CardTitle>
			<CardDescription>
				{#if data.needsCode}
					Enter the code displayed on your device
				{:else}
					Authorize this device to access your account
				{/if}
			</CardDescription>
		</CardHeader>

		<CardContent>
			{#if data.error}
				<Alert variant="destructive" class="mb-4">
					<AlertDescription>{data.error}</AlertDescription>
				</Alert>
			{/if}

			{#if form?.error}
				<Alert variant="destructive" class="mb-4">
					<AlertDescription>{form.error}</AlertDescription>
				</Alert>
			{/if}

			{#if form?.success}
				<Alert class="mb-4">
					<AlertDescription>Device authorized successfully! You can close this window.</AlertDescription>
				</Alert>
			{/if}

			{#if clientError}
				<Alert variant="destructive" class="mb-4">
					<AlertDescription>{clientError}</AlertDescription>
				</Alert>
			{/if}

			{#if data.needsCode}
				<form method="GET" class="space-y-4">
					<div class="space-y-2">
						<Label for="user_code">Device Code</Label>
						<Input
							id="user_code"
							name="user_code"
							bind:value={userCodeInput}
							placeholder="XXXX-XXXX"
							class="text-center text-2xl tracking-widest font-mono"
							required
						/>
					</div>
					<Button type="submit" class="w-full">Continue</Button>
				</form>
			{:else if !form?.success}
				<div class="space-y-4">
					<div class="p-4 bg-muted rounded-lg text-center">
						<p class="text-sm text-muted-foreground mb-2">Device Code</p>
						<p class="text-2xl font-mono tracking-widest">{data.userCode}</p>
					</div>

					{#if data.clientId}
						<div class="text-sm">
							<p class="text-muted-foreground">Client:</p>
							<p class="font-mono">{data.clientId}</p>
						</div>
					{/if}

					{#if data.scopes}
						<div class="text-sm">
							<p class="text-muted-foreground">Requested scopes:</p>
							<p>{data.scopes}</p>
						</div>
					{/if}

					<form id="approve-form" method="POST" action="?/approve">
						<input type="hidden" name="user_code" value={data.userCode} />
						<input type="hidden" name="event" bind:value={eventJson} />

						<Button
							type="button"
							class="w-full"
							onclick={signAndApprove}
							disabled={isLoading}
						>
							{#if isLoading}
								Authorizing...
							{:else}
								Approve with Nostr
							{/if}
						</Button>
					</form>

					<form method="POST" action="?/deny">
						<input type="hidden" name="user_code" value={data.userCode} />
						<Button type="submit" variant="outline" class="w-full">
							Deny
						</Button>
					</form>
				</div>
			{/if}
		</CardContent>
	</Card>
</div>

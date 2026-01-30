<script lang="ts">
	import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	let { data, form } = $props();

	let isLoading = $state(false);
	let eventJson = $state('');
	let clientError = $state('');

	async function signWithNostr() {
		if (!window.nostr) {
			clientError = 'No Nostr extension found. Please install a NIP-07 compatible extension like Alby or nos2x.';
			return;
		}

		isLoading = true;
		clientError = '';

		try {
			const event = {
				kind: 22242,
				created_at: Math.floor(Date.now() / 1000),
				tags: [
					['challenge', data.challenge],
					['relay', window.location.origin]
				],
				content: `Login to ${window.location.origin}`
			};

			const signedEvent = await window.nostr.signEvent(event);
			eventJson = JSON.stringify(signedEvent);

			const formElement = document.getElementById('login-form') as HTMLFormElement;
			formElement?.submit();
		} catch (error) {
			console.error('Signing failed:', error);
			clientError = 'Failed to sign with Nostr extension. Please try again.';
			isLoading = false;
		}
	}
</script>

<svelte:head>
	<title>Login - Nostr OIDC</title>
</svelte:head>

<div class="min-h-screen flex items-center justify-center bg-background p-4">
	<Card class="w-full max-w-md">
		<CardHeader class="text-center">
			<CardTitle class="text-2xl">Login with Nostr</CardTitle>
			<CardDescription>
				Sign in using your Nostr identity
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

			{#if clientError}
				<Alert variant="destructive" class="mb-4">
					<AlertDescription>{clientError}</AlertDescription>
				</Alert>
			{/if}

			<form id="login-form" method="POST" class="space-y-4">
				<input type="hidden" name="uid" value={data.uid} />
				<input type="hidden" name="event" bind:value={eventJson} />

				<div class="space-y-2">
					<p class="text-sm text-muted-foreground text-center">
						Click the button below to sign with your Nostr extension.
						This will prove your identity without sharing your private key.
					</p>
				</div>

				<Button
					type="button"
					class="w-full"
					onclick={signWithNostr}
					disabled={isLoading || !!data.error}
				>
					{#if isLoading}
						Signing...
					{:else}
						Sign with Nostr Extension
					{/if}
				</Button>
			</form>
		</CardContent>

		<CardFooter class="flex flex-col gap-2 text-center text-sm text-muted-foreground">
			<p>
				Don't have a Nostr extension?
			</p>
			<p>
				Try <a href="https://getalby.com" target="_blank" rel="noopener" class="underline">Alby</a> or
				<a href="https://github.com/nicholasjackson/nos2x" target="_blank" rel="noopener" class="underline">nos2x</a>
			</p>
		</CardFooter>
	</Card>
</div>

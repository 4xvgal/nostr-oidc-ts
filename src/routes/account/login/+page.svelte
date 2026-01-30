<script lang="ts">
	import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	let { form } = $props();

	let isLoading = $state(false);
	let clientError = $state('');

	async function signWithNostr() {
		if (!window.nostr) {
			clientError = 'No Nostr extension found. Please install a NIP-07 compatible extension.';
			return;
		}

		isLoading = true;
		clientError = '';

		try {
			const event = {
				kind: 22242,
				created_at: Math.floor(Date.now() / 1000),
				tags: [
					['purpose', 'account_login'],
					['relay', window.location.origin]
				],
				content: `Account login to ${window.location.origin}`
			};

			const signedEvent = await window.nostr.signEvent(event);
			const eventJsonStr = JSON.stringify(signedEvent);

			const eventInput = document.getElementById('event-input') as HTMLInputElement;
			if (eventInput) {
				eventInput.value = eventJsonStr;
			}

			const formElement = document.getElementById('account-login-form') as HTMLFormElement;
			formElement?.submit();
		} catch (error) {
			console.error('Signing failed:', error);
			clientError = 'Failed to sign with Nostr extension.';
			isLoading = false;
		}
	}
</script>

<svelte:head>
	<title>Account Login - Nostr OIDC</title>
</svelte:head>

<div class="min-h-screen flex items-center justify-center bg-background p-4">
	<Card class="w-full max-w-md">
		<CardHeader class="text-center">
			<CardTitle class="text-2xl">Account Login</CardTitle>
			<CardDescription>
				Sign in with your Nostr identity to manage your account
			</CardDescription>
		</CardHeader>

		<CardContent>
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

			<form id="account-login-form" method="POST" action="?/login" class="space-y-4">
				<input type="hidden" id="event-input" name="event" />

				<p class="text-sm text-muted-foreground text-center">
					Click the button below to sign with your Nostr extension.
				</p>

				<Button
					type="button"
					class="w-full"
					onclick={signWithNostr}
					disabled={isLoading}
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

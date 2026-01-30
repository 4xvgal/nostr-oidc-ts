<script lang="ts">
	import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	let { form } = $props();

	let isLoading = $state(false);
	let eventJson = $state('');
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
					['purpose', 'admin_login'],
					['relay', window.location.origin]
				],
				content: `Admin login to ${window.location.origin}`
			};

			const signedEvent = await window.nostr.signEvent(event);
			const eventJsonStr = JSON.stringify(signedEvent);

			// Set value directly on DOM element to avoid timing issues
			const eventInput = document.getElementById('event-input') as HTMLInputElement;
			if (eventInput) {
				eventInput.value = eventJsonStr;
			}

			const formElement = document.getElementById('admin-login-form') as HTMLFormElement;
			formElement?.submit();
		} catch (error) {
			console.error('Signing failed:', error);
			clientError = 'Failed to sign with Nostr extension.';
			isLoading = false;
		}
	}
</script>

<svelte:head>
	<title>Admin Login - Nostr OIDC</title>
</svelte:head>

<div class="min-h-screen flex items-center justify-center bg-background p-4">
	<Card class="w-full max-w-md">
		<CardHeader class="text-center">
			<CardTitle class="text-2xl">Admin Login</CardTitle>
			<CardDescription>
				Sign in with your admin Nostr identity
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

			<form id="admin-login-form" method="POST" action="?/login" class="space-y-4">
				<input type="hidden" id="event-input" name="event" />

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
	</Card>
</div>

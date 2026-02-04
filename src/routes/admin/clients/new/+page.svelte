<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '$lib/components/ui/card';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	let { form } = $props();

	let redirectUris = $state(['']);

	function addRedirectUri() {
		redirectUris = [...redirectUris, ''];
	}

	function removeRedirectUri(index: number) {
		redirectUris = redirectUris.filter((_, i) => i !== index);
	}
</script>

<svelte:head>
	<title>New Client - Admin</title>
</svelte:head>

<div class="max-w-2xl">
	<Card>
		<CardHeader>
			<CardTitle>Create OAuth Client</CardTitle>
		</CardHeader>

		<form method="POST">
			<CardContent class="space-y-4">
				{#if form?.error}
					<Alert variant="destructive">
						<AlertDescription>{form.error}</AlertDescription>
					</Alert>
				{/if}

				{#if form?.secret}
					<Alert>
						<AlertDescription>
							<strong>Client Secret (save this, shown only once):</strong>
							<code class="block mt-2 p-2 bg-muted rounded font-mono text-sm break-all">
								{form.secret}
							</code>
						</AlertDescription>
					</Alert>
				{/if}

				<div class="space-y-2">
					<Label for="id">Client ID (optional)</Label>
					<Input
						id="id"
						name="id"
						placeholder="Leave empty for auto-generated ID"
					/>
				</div>

				<div class="space-y-2">
					<Label>Redirect URIs</Label>
					{#each redirectUris as uri, i}
						<div class="flex gap-2">
							<Input
								name="redirectUris"
								bind:value={redirectUris[i]}
								placeholder="https://example.com/callback"
								required
							/>
							{#if redirectUris.length > 1}
								<Button type="button" variant="outline" onclick={() => removeRedirectUri(i)}>
									Remove
								</Button>
							{/if}
						</div>
					{/each}
					<Button type="button" variant="outline" onclick={addRedirectUri}>
						Add Redirect URI
					</Button>
				</div>

				<div class="space-y-2">
					<Label for="applicationType">Application Type</Label>
					<select name="applicationType" id="applicationType" class="w-full p-2 border rounded">
						<option value="web">Web</option>
						<option value="native">Native</option>
					</select>
				</div>

				<div class="space-y-2">
					<Label for="tokenEndpointAuthMethod">Token Endpoint Auth Method</Label>
					<select name="tokenEndpointAuthMethod" id="tokenEndpointAuthMethod" class="w-full p-2 border rounded">
						<option value="client_secret_basic">client_secret_basic</option>
						<option value="client_secret_post">client_secret_post</option>
						<option value="none">none</option>
					</select>
				</div>
				<div class="space-y-2">
					<Label>Grant Types</Label>
					<div class="space-y-2">
						<div class="flex items-center gap-2">
							<input
								type="checkbox"
								id="grant-authorization_code"
								name="grantTypes"
								value="authorization_code"
								checked
								class="rounded"
							/>
							<label for="grant-authorization_code" class="text-sm">authorization_code</label>
						</div>
						<div class="flex items-center gap-2">
							<input
								type="checkbox"
								id="grant-refresh_token"
								name="grantTypes"
								value="refresh_token"
								checked
								class="rounded"
							/>
							<label for="grant-refresh_token" class="text-sm">refresh_token</label>
						</div>
						<div class="flex items-center gap-2">
							<input
								type="checkbox"
								id="grant-device_code"
								name="grantTypes"
								value="urn:ietf:params:oauth:grant-type:device_code"
								class="rounded"
							/>
							<label for="grant-device_code" class="text-sm">urn:ietf:params:oauth:grant-type:device_code</label>
						</div>
					</div>
				</div>
			</CardContent>

			<CardFooter class="flex gap-2">
				<Button type="submit">Create Client</Button>
				<Button variant="outline" href="/admin/clients">Cancel</Button>
			</CardFooter>
		</form>
	</Card>
</div>

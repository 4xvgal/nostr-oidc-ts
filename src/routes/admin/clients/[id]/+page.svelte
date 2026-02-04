<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '$lib/components/ui/card';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	let { data, form } = $props();

	let redirectUris = $state<string[]>([]);

	$effect(() => {
		redirectUris = data.client.redirectUris || [''];
	});

	function addRedirectUri() {
		redirectUris = [...redirectUris, ''];
	}

	function removeRedirectUri(index: number) {
		redirectUris = redirectUris.filter((_, i) => i !== index);
	}
</script>

<svelte:head>
	<title>Edit Client - Admin</title>
</svelte:head>

<div class="max-w-2xl">
	<Card>
		<CardHeader>
			<CardTitle>Edit OAuth Client</CardTitle>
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
						<AlertDescription>Client updated successfully</AlertDescription>
					</Alert>
				{/if}

				{#if form?.newSecret}
					<Alert>
						<AlertDescription>
							<strong>New Client Secret (save this, shown only once):</strong>
							<code class="block mt-2 p-2 bg-muted rounded font-mono text-sm break-all">
								{form.newSecret}
							</code>
						</AlertDescription>
					</Alert>
				{/if}

				<div class="space-y-2">
					<Label>Client ID</Label>
					<Input value={data.client.id} disabled class="font-mono" />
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
					<select
						name="applicationType"
						id="applicationType"
						class="w-full p-2 border rounded"
						value={data.client.applicationType}
					>
						<option value="web">Web</option>
						<option value="native">Native</option>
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
								checked={data.client.grantTypes?.includes('authorization_code')}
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
								checked={data.client.grantTypes?.includes('refresh_token')}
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
								checked={data.client.grantTypes?.includes('urn:ietf:params:oauth:grant-type:device_code')}
								class="rounded"
							/>
							<label for="grant-device_code" class="text-sm">urn:ietf:params:oauth:grant-type:device_code</label>
						</div>
					</div>
				</div>
			</CardContent>

			<CardFooter class="flex gap-2">
				<Button type="submit">Save Changes</Button>
				<Button variant="outline" href="/admin/clients">Cancel</Button>
			</CardFooter>
		</form>

		<div class="px-6 pb-6 flex gap-2">
			<form method="POST" action="?/resetSecret">
				<Button variant="outline" type="submit">Reset Secret</Button>
			</form>
			<form method="POST" action="?/delete">
				<Button variant="destructive" type="submit">Delete Client</Button>
			</form>
		</div>
	</Card>
</div>

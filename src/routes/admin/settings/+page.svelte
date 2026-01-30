<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '$lib/components/ui/card';
	import { Alert, AlertDescription } from '$lib/components/ui/alert';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Settings - Admin</title>
</svelte:head>

<div class="space-y-6">
	<h1 class="text-3xl font-bold">Settings</h1>

	{#if form?.success}
		<Alert>
			<AlertDescription>Settings updated successfully</AlertDescription>
		</Alert>
	{/if}

	{#if form?.error}
		<Alert variant="destructive">
			<AlertDescription>{form.error}</AlertDescription>
		</Alert>
	{/if}

	<div class="grid gap-6 md:grid-cols-2">
		<Card>
			<CardHeader>
				<CardTitle>General Settings</CardTitle>
			</CardHeader>
			<form method="POST" action="?/updateConfig">
				<CardContent class="space-y-4">
					<div class="space-y-2">
						<Label for="maxClients">Max Clients</Label>
						<Input
							type="number"
							id="maxClients"
							name="maxClients"
							value={data.config.maxClients}
							min="1"
							max="1000"
						/>
					</div>

					<div class="space-y-2">
						<Label for="maxUsers">Max Users</Label>
						<Input
							type="number"
							id="maxUsers"
							name="maxUsers"
							value={data.config.maxUsers}
							min="1"
							max="100000"
						/>
					</div>

					<div class="space-y-2">
						<Label for="registrationType">Registration Type</Label>
						<select
							name="registrationType"
							id="registrationType"
							class="w-full p-2 border rounded"
							value={data.config.registrationType}
						>
							<option value="manual">Manual (admin approval required)</option>
							<option value="open">Open (with Web of Trust check)</option>
						</select>
					</div>
				</CardContent>
				<CardFooter>
					<Button type="submit">Save Settings</Button>
				</CardFooter>
			</form>
		</Card>

		<Card>
			<CardHeader>
				<CardTitle>Admin Nsec (for Vertex WoT)</CardTitle>
			</CardHeader>
			<form method="POST" action="?/updateNsec">
				<CardContent class="space-y-4">
					<p class="text-sm text-muted-foreground">
						The admin nsec is used to query the Vertex relay for Web of Trust verification
						when registration type is set to "open".
					</p>

					<div class="space-y-2">
						<Label for="nsec">Admin Nsec</Label>
						<Input
							type="password"
							id="nsec"
							name="nsec"
							placeholder={data.config.hasNsec ? '••••••••••••••••' : 'nsec1...'}
						/>
					</div>

					{#if data.config.hasNsec}
						<p class="text-sm text-muted-foreground">
							An nsec is currently configured. Leave empty to keep existing.
						</p>
					{/if}
				</CardContent>
				<CardFooter class="flex gap-2">
					<Button type="submit">Update Nsec</Button>
					{#if data.config.hasNsec}
						<form method="POST" action="?/clearNsec" class="inline">
							<Button variant="outline" type="submit">Clear Nsec</Button>
						</form>
					{/if}
				</CardFooter>
			</form>
		</Card>
	</div>
</div>

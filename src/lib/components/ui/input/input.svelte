<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { cn } from '$lib/utils';

	type Props = Omit<HTMLInputAttributes, 'value'> & {
		class?: string;
		value?: string | number | null;
	};

	let {
		class: className,
		value = $bindable(''),
		type = 'text',
		...restProps
	}: Props = $props();

	const inputClass = $derived(cn(
		'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
		className
	));
</script>

<input
	{type}
	class={inputClass}
	bind:value
	{...restProps}
/>

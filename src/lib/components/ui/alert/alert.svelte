<script lang="ts" module>
	export type AlertVariant = 'default' | 'destructive';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '$lib/utils';

	type Props = HTMLAttributes<HTMLDivElement> & {
		variant?: AlertVariant;
		class?: string;
		children?: Snippet;
	};

	let { variant = 'default', class: className, children, ...restProps }: Props = $props();

	const variants: Record<AlertVariant, string> = {
		default: 'bg-background text-foreground',
		destructive: 'border-destructive/50 text-destructive dark:border-destructive [&>svg]:text-destructive'
	};
</script>

<div
	role="alert"
	class={cn(
		'relative w-full rounded-lg border px-4 py-3 text-sm [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-foreground [&>svg~*]:pl-7',
		variants[variant],
		className
	)}
	{...restProps}
>
	{@render children?.()}
</div>

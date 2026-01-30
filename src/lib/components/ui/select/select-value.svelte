<script lang="ts">
	type Props = {
		placeholder?: string;
		class?: string;
	};

	let { placeholder = 'Select an option', class: className }: Props = $props();
</script>

<span class={className}>{placeholder}</span>

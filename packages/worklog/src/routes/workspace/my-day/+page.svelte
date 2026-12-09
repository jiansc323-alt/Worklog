<script lang="ts">
    import MyDayBoard from "$lib/components/app/my-day/my-day-board.svelte";
    import * as m from "$lib/paraglide/messages.js";
</script>

<svelte:head>
    <title>{m.sidebar_my_day()}</title>
</svelte:head>

<MyDayBoard />

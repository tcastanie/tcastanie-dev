<script lang="ts" setup>
const route = useRoute()
const { t } = useI18n()
const getRouteBaseName = useRouteBaseName()
const { partyMode } = usePartyMode()
const { hyperjump } = useHyperjump()

const items = computed(() => [
  {
    label: t('nav1'),
    icon: 'i-mingcute-folder-open-2-line',
    to: '/portfolio',
    active: getRouteBaseName(route)?.startsWith('portfolio'),
  },
  {
    label: t('nav2'),
    icon: 'i-mingcute-profile-line',
    to: '/cv',
  },
])
</script>

<template>
  <UHeader
    title="tcastanie.dev"
    to="/"
    mode="slideover"
    class="font-hubot [view-transition-name:site-header]"
    :ui="{
      root: partyMode ? 'backdrop-blur-none' : undefined,
      body: 'grid',
      content: 'max-w-xs',
    }"
  >
    <UNavigationMenu :items="items" variant="link" />

    <template #right>
      <button
        v-if="partyMode"
        type="button"
        class="me-4 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        :aria-label="$t('party_off')"
        :title="$t('party_off')"
        @click="hyperjump($event.currentTarget)"
      >
        <img src="/gifs/earth.gif" alt="" width="36" height="36" class="block">
      </button>
      <LazySelectLocale hydrate-on-interaction class="hidden lg:flex" />

      <UButton
        icon="i-mingcute-celebrate-line"
        color="neutral" variant="ghost"
        :aria-label="partyMode ? $t('party_off') : $t('party_on')"
        :aria-pressed="partyMode"
        :class="{ 'animate-spin': partyMode }"
        @click="hyperjump($event.currentTarget)"
      />

      <UColorModeButton variant="ghost" />

      <UButton icon="i-mingcute-github-line" to="https://github.com/tcastanie" target="_blank" aria-label="GitHub" variant="ghost" color="neutral" />
    </template>

    <template #body>
      <LazySelectLocale class="lg:hidden justify-self-end mb-4" />
      <UNavigationMenu
        :items="items"
        orientation="vertical"
        class="-mx-2.5"
        :ui="{
          link: 'text-lg py-2.5 gap-2.5',
          linkLeadingIcon: 'size-6',
        }"
      />
    </template>
  </UHeader>
</template>

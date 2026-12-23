<script lang="ts" setup>
const { partyMode } = usePartyMode()
const { hyperjump } = useHyperjump()
</script>

<template>
  <UFooter :ui="{ left: 'text-muted text-sm gap-x-2' }">
    <template #left>
      <UIcon name="i-mingcute-copyright-line" class="size-4" />
      <div>CC BY-NC-SA 4.0</div>
      <div>tcastanie.dev <NuxtTime :datetime="Date.now()" year="numeric" /></div>
    </template>

    <img v-if="partyMode" src="/gifs/valid-html40.png" width="88" height="31">
    <UButton
      icon="i-mingcute-celebrate-line"
      color="neutral" variant="ghost"
      :aria-label="partyMode ? $t('party_off') : $t('party_on')"
      :aria-pressed="partyMode"
      :class="{ 'animate-spin': partyMode }"
      @click="hyperjump($event.currentTarget)"
    />
    <img v-if="partyMode" src="/gifs/valid-css2.png" width="88" height="31">

    <template #right>
      <UButton :to="contactLinks.email" icon="i-mingcute-mail-send-line" :aria-label="$t('email')" color="neutral" variant="ghost" />
      <UButton :to="contactLinks.linkedin" target="_blank" icon="i-mingcute-linkedin-line" aria-label="LinkedIn" color="neutral" variant="ghost" />
      <UButton :to="contactLinks.malt" target="_blank" aria-label="Malt" color="neutral" variant="ghost" square>
        <SvgMalt class="size-5" />
      </UButton>
      <LazyDrawerContact hydrate-on-interaction>
        <UButton
          :label="$t('contact')"
          trailing-icon="i-mingcute-send-plane-line"
          variant="ghost"
        />
      </LazyDrawerContact>
    </template>
  </UFooter>
  <audio
    v-if="partyMode"
    src="/sg1.mp3"
    controls
    autoplay
    loop
    volume="0.4"
    class="fixed bottom-0 left-0 mx-auto"
  />
</template>

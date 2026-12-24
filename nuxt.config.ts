import { definePerson } from 'nuxt-schema-org/schema'

export default defineNuxtConfig({
  modules: [
    '@nuxt/fonts',
    '@nuxt/ui',
    '@nuxtjs/i18n',
    '@nuxtjs/seo',
    '@nuxt/content',
    '@nuxt/image',
    '@nuxt/eslint',
  ],
  $development: {
    site: {
      url: 'http://localhost:3000',
    },
  },
  devtools: { enabled: true },
  app: {
    rootAttrs: {
      class: 'font-mona',
    },
    head: {
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', href: '/favicon.ico', type: 'image/x-icon' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
        {
          rel: 'icon',
          href: '/favicon-32x32.png',
          sizes: '32x32',
          type: 'image/png',
        },
        {
          rel: 'icon',
          href: '/favicon-16x16.png',
          sizes: '16x16',
          type: 'image/png',
        },
      ],
      meta: [
        { name: 'theme-color', content: '#E6375A' },
        { name: 'theme-color', content: '#E02956', media: '(prefers-color-scheme: dark)' },
      ],
    },
  },
  css: ['~/assets/css/main.css'],
  site: {
    name: 'Thibaut Castanié',
    url: 'https://tcastanie.dev',
  },
  content: {
    experimental: { sqliteConnector: 'native' },
  },
  runtimeConfig: {
    public: {
      umami: '',
      pallas: '',
    },
  },
  routeRules: {
    '/projets': {
      redirect: { to: '/portfolio', statusCode: 301 },
    },
    '/projects': {
      redirect: { to: '/portfolio', statusCode: 301 },
    },
    '/blog': {
      redirect: { to: '/portfolio', statusCode: 301 },
    },
    '/portfolio/plateforme-apprentissage': {
      redirect: { to: '/portfolio', statusCode: 301 },
    },
    '/portfolio/learning-platform': {
      redirect: { to: '/portfolio', statusCode: 301 },
    },
    '/en/portfolio/learning-platform': {
      redirect: { to: '/en/portfolio', statusCode: 301 },
    },
    '/cv/CV_Thibaut_Castanié.pdf': {
      redirect: { to: '/cv', statusCode: 301 },
    },
    '/cv/CV_Thibaut_Castanié_EN.pdf': {
      redirect: { to: '/en/cv', statusCode: 301 },
    },
  },
  future: {
    compatibilityVersion: 5,
  },
  experimental: {
    viewTransition: true,
    nitroAutoImports: true,
  },
  compatibilityDate: '2025-05-29',
  nitro: {
    prerender: {
      autoSubfolderIndex: false,
      routes: [
        '/_ipx/s_1024x684/404-dark.webp',
        '/_ipx/s_1024x684/404-light.webp',
        '/_ipx/s_512x342/404-dark.webp',
        '/_ipx/s_512x342/404-light.webp',
      ],
    },
  },
  vite: {
    optimizeDeps: {
      include: [
        '@unhead/schema-org/vue',
        '@vue/devtools-kit',
      ],
    },
  },
  eslint: {
    config: {
      standalone: false,
      stylistic: true,
    },
  },
  i18n: {
    baseUrl: 'https://tcastanie.dev',
    locales: [
      {
        code: 'fr',
        name: 'Français',
        language: 'fr',
        file: 'fr.json',
        dir: 'ltr',
      },
      {
        code: 'en',
        name: 'English',
        language: 'en',
        file: 'en.json',
        dir: 'ltr',
      },
    ],
    defaultLocale: 'fr',
    strategy: 'prefix_except_default',
    // Googlebot followed the detection from / to /en and saw the French home page in English
    detectBrowserLanguage: false,
  },
  icon: {
    clientBundle: {
      scan: {
        globInclude: [
          '**/*.{vue,jsx,tsx,md,mdc,mdx,yml,yaml}',
          '**/app.config.ts',
        ],
      },
    },
  },

  robots: {
    credits: false,
    groups: [
      {
        userAgent: '*',
        allow: '/',
        contentUsage: {
          'train-ai': 'n',
          'search': 'y',
        },
        contentSignal: {
          'ai-train': 'no',
          'search': 'yes',
          'ai-input': 'yes',
        },
      },
    ],
  },

  schemaOrg: {
    identity: definePerson({
      name: 'Thibaut Castanié',
      givenName: 'Thibaut',
      familyName: 'Castanié',
      image: '/avatar.jpg',
      description: 'Freelance web developer, front-end expert specialized in Vue.js, Nuxt and Directus',
      jobTitle: 'Freelance web developer',
      email: 'contact@tcastanie.dev',
      alternateName: 'tcastanie.dev',
      url: 'https://tcastanie.dev',
      knowsAbout: [
        'JavaScript',
        'TypeScript',
        'Vue.js',
        'Nuxt',
        'Directus',
        'Artificial intelligence',
        'Front-end development',
        'Web development',
      ],
      address: {
        '@type': 'PostalAddress',
        'addressLocality': 'Montpellier',
        'addressRegion': 'Occitanie',
        'addressCountry': 'FR',
      },
      alumniOf: {
        '@type': 'CollegeOrUniversity',
        'name': 'Université de Montpellier',
        'url': 'https://www.umontpellier.fr',
      },
      sameAs: [
        'https://github.com/tcastanie',
        'https://www.linkedin.com/in/tcastanie',
        'https://www.malt.fr/profile/tcastanie',
      ],
    }),
  },

  sitemap: {
    zeroRuntime: true,
  },
})

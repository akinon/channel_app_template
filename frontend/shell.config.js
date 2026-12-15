export default {
  apps: [
    {
      url: 'http://localhost:4001',
      name: 'Channel App',
      type: 'full_page',
      navTitle: 'Channel App',
    },
  ],
  shell: {
    port: 4000,
    theme: 'omnitron',
    title: '{{projectName}} Development',
  },
  data: {
    omnitronToken: process.env.VITE_OMNI_TOKEN,
  },
};

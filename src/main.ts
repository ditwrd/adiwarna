import { mount } from 'svelte';
import App from './App.svelte';
// oxlint-disable-next-line import/no-unassigned-import -- Vite side-effect CSS import
import './app.css';

const target = document.getElementById('app');

if (!target) throw new Error('Missing #app mount point');

mount(App, { target });

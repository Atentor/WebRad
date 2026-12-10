import { serve } from './protocol';
import { tools } from './tools';

// stdout carries the protocol; diagnostics go to stderr only.
// Writes are opt-in so a client cannot modify a project by default.
serve(
  tools,
  { name: 'webrad', version: '0.1.0' },
  { allowWrites: process.argv.includes('--allow-writes') },
);

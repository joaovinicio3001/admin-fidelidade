import { createClient } from '@supabase/supabase-js';
import { Database } from './database.types';

const supabaseUrl = 'https://ltqrxfvjhqsajpkwihsm.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx0cXJ4ZnZqaHFzYWpwa3dpaHNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU1NTIxNjQsImV4cCI6MjA3MTEyODE2NH0.yrBC3HZgDbctw2aO9GhRSFun_ILEmTOLJT3wKqQikUw';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Supabase URL and Anon Key are required.');
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);
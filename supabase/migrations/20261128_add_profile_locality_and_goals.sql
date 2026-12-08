-- ==============================================================================
-- MIGRACIÓN: Nuevos campos de perfil (Localidad y Objetivos de Entrenamiento)
-- Proyecto: Sermoa App
-- Fecha: 2026-11-28
-- ==============================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS city VARCHAR(150),
    ADD COLUMN IF NOT EXISTS training_goals TEXT[] DEFAULT '{}'::TEXT[];

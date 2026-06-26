-- Fix infinite recursion in RLS policies
-- The admin check was querying profiles table which triggered the same policy

-- Drop the problematic admin policies that cause recursion
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all projects" ON public.projects;
DROP POLICY IF EXISTS "Admins can view all photos" ON public.product_photos;
DROP POLICY IF EXISTS "Admins can view all amazon data" ON public.amazon_data;
DROP POLICY IF EXISTS "Admins can view all insights" ON public.insights;
DROP POLICY IF EXISTS "Admins can view all slots" ON public.image_slots;
DROP POLICY IF EXISTS "Admins can manage packages" ON public.credit_packages;
DROP POLICY IF EXISTS "Admins can view all purchases" ON public.purchases;
DROP POLICY IF EXISTS "Admins can manage rules" ON public.image_rules;

-- Create a security definer function to check admin status without triggering RLS
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM public.profiles WHERE id = auth.uid()),
    false
  )
$$;

-- Recreate admin policies using the security definer function
CREATE POLICY "Admins can view all profiles" ON public.profiles 
  FOR SELECT USING (public.is_admin());

CREATE POLICY "Admins can view all projects" ON public.projects 
  FOR SELECT USING (public.is_admin());

CREATE POLICY "Admins can view all photos" ON public.product_photos 
  FOR SELECT USING (public.is_admin());

CREATE POLICY "Admins can view all amazon data" ON public.amazon_data 
  FOR SELECT USING (public.is_admin());

CREATE POLICY "Admins can view all insights" ON public.insights 
  FOR SELECT USING (public.is_admin());

CREATE POLICY "Admins can view all slots" ON public.image_slots 
  FOR SELECT USING (public.is_admin());

CREATE POLICY "Admins can manage packages" ON public.credit_packages 
  FOR ALL USING (public.is_admin());

CREATE POLICY "Admins can view all purchases" ON public.purchases 
  FOR SELECT USING (public.is_admin());

CREATE POLICY "Admins can manage rules" ON public.image_rules 
  FOR ALL USING (public.is_admin());

import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').toLowerCase().trim();

  let localProducts: any[] = [];
  let externalProducts: any[] = [];

  try {
    // 1. Ищем в ТВОЕЙ таблице products в Supabase
    let dbQuery = supabase.from('products').select('*');
    if (query) {
      dbQuery = dbQuery.ilike('title', `%${query}%`);
    }
    const { data: dbData, error } = await dbQuery.limit(15);

    if (error) {
      console.error('Ошибка Supabase products:', error);
    }

    if (dbData && dbData.length > 0) {
      localProducts = dbData.map((p: any) => ({
        code: p.id,
        title: p.title,
        brands: '⭐ Моя база (сырые)',
        calories: Number(p.calories_per_100g),
        proteins: Number(p.proteins_per_100g),
        fats: Number(p.fats_per_100g),
        carbs: Number(p.carbs_per_100g),
      }));
    }

    // 2. Ищем в Open Food Facts (если пользователь что-то ввел)
    if (query) {
      const res = await fetch(
        `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
          query
        )}&search_simple=1&action=process&json=1&page_size=5`,
        { headers: { 'User-Agent': 'EmBodyApp/1.0 (student-project)' } }
      );

      if (res.ok) {
        const offData = await res.json();
        externalProducts = (offData.products || [])
          .filter((p: any) => (p.product_name_ru || p.product_name) && p.nutriments)
          .map((p: any) => ({
            code: p.code || Math.random().toString(),
            title: p.product_name_ru || p.product_name,
            brands: p.brands ? `OFF: ${p.brands}` : 'Open Food Facts',
            calories: Math.round(p.nutriments['energy-kcal_100g'] || 0),
            proteins: Number((p.nutriments.proteins_100g || 0).toFixed(1)),
            fats: Number((p.nutriments.fat_100g || 0).toFixed(1)),
            carbs: Number((p.nutriments.carbohydrates_100g || 0).toFixed(1)),
          }))
          .filter((p: any) => p.calories > 0);
      }
    }

    // Соединяем: СНАЧАЛА твоя база, ПОТОМ Open Food Facts
    const combined = [...localProducts, ...externalProducts];
    return NextResponse.json({ products: combined });
  } catch (err) {
    console.error('Ошибка API products:', err);
    return NextResponse.json({ products: localProducts });
  }
}

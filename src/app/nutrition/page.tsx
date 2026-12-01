'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { md3 } from '@/components/ui/MD3Theme';

interface SuggestedProduct {
  code: string;
  title: string;
  brands?: string;
  calories: number;
  proteins: number;
  fats: number;
  carbs: number;
}

interface IngredientItem {
  id: string;
  title: string;
  weightG: number;
  cookingMethod: string;
  calories: number;
  proteins: number;
  fats: number;
  carbs: number;
}

interface FoodLog {
  id: string;
  product_name: string;
  weight_g: number;
  calories: number;
  proteins: number;
  fats: number;
  carbs: number;
  consumed_at: string;
}

interface Recipe {
  id: string;
  author_id: string;
  title: string;
  category: string;
  image_url: string | null;
  cooking_method: string | null;
  total_calories: number;
  total_proteins?: number | null;
  total_fats?: number | null;
  total_carbs?: number | null;
  is_published: boolean;
}

const COOKING_METHODS = [
  { label: 'Без обработки / сырой', multiplier: 1.0, extraKcalPer100g: 0 },
  { label: 'Варка / на пару', multiplier: 1.0, extraKcalPer100g: 0 },
  { label: 'Запекание в духовке', multiplier: 1.02, extraKcalPer100g: 5 },
  { label: 'Тушение', multiplier: 1.05, extraKcalPer100g: 10 },
  { label: 'Жарка на масле', multiplier: 1.15, extraKcalPer100g: 45 },
];

const RECIPE_CATEGORIES = ['Все', 'Мои блюда', 'Завтраки', 'Обеды', 'Ужины', 'Перекусы'];
const DEFAULT_WATER_TARGET = 2200;

function getTodayUtcRange() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  const todayStr = `${year}-${month}-${day}`;

  const nextDay = new Date(Date.UTC(year, now.getUTCMonth(), now.getUTCDate() + 1));
  const nextYear = nextDay.getUTCFullYear();
  const nextMonth = String(nextDay.getUTCMonth() + 1).padStart(2, '0');
  const nextDayNum = String(nextDay.getUTCDate()).padStart(2, '0');

  return {
    startIso: `${todayStr}T00:00:00.000Z`,
    endIso: `${nextYear}-${nextMonth}-${nextDayNum}T00:00:00.000Z`,
  };
}

export default function NutritionPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'diary' | 'water' | 'recipes'>('diary');

  const [waterTarget, setWaterTarget] = useState<number>(DEFAULT_WATER_TARGET);
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [totalWater, setTotalWater] = useState<number>(0);

  const [dishTitle, setDishTitle] = useState('');
  const [productInput, setProductInput] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestedProduct[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const [currentSelectedProduct, setCurrentSelectedProduct] = useState<SuggestedProduct | null>(null);
  const [currentWeight, setCurrentWeight] = useState<string>('100');
  const [currentMethod, setCurrentMethod] = useState<string>(COOKING_METHODS[0].label);
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);

  const [showAddCustomModal, setShowAddCustomModal] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customKcal, setCustomKcal] = useState('');
  const [customProt, setCustomProt] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customCarb, setCustomCarb] = useState('');
  const [customMsg, setCustomMsg] = useState('');

  const [saveToMyDishes, setSaveToMyDishes] = useState<boolean>(true);
  const [publishAsRecipe, setPublishAsRecipe] = useState<boolean>(false);
  const [recipeCategory, setRecipeCategory] = useState<string>('Завтраки');
  const [recipeImageUrl, setRecipeImageUrl] = useState<string>('');
  const [recipeDescription, setRecipeDescription] = useState<string>('');

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Все');
  const [savedRecipeIds, setSavedRecipeIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const resetNutritionState = useCallback(() => {
    setWaterTarget(DEFAULT_WATER_TARGET);
    setFoodLogs([]);
    setTotalWater(0);
    setIngredients([]);
    setDishTitle('');
    setProductInput('');
    setCurrentSelectedProduct(null);
    setSuggestions([]);
    setRecipes([]);
    setSavedRecipeIds([]);
    setStatusMsg('');
    setErrorMsg('');
  }, []);

  const loadUserData = useCallback(async (uid: string) => {
    const { data, error } = await supabase
      .from('users')
      .select('daily_water_target_ml')
      .eq('id', uid)
      .maybeSingle();

    if (!error && data?.daily_water_target_ml && Number(data.daily_water_target_ml) >= 250) {
      setWaterTarget(Number(data.daily_water_target_ml));
    } else {
      setWaterTarget(DEFAULT_WATER_TARGET);
    }
  }, []);

  const loadTodayLogs = useCallback(async (uid: string) => {
    const { startIso, endIso } = getTodayUtcRange();

    const { data: logs, error: logsErr } = await supabase
      .from('food_logs')
      .select('*')
      .eq('user_id', uid)
      .gte('consumed_at', startIso)
      .lt('consumed_at', endIso)
      .order('consumed_at', { ascending: false });

    if (logsErr) {
      setErrorMsg(`Ошибка загрузки дневника питания: ${logsErr.message}`);
    } else {
      setFoodLogs(logs ?? []);
    }

    const { data: water, error: waterErr } = await supabase
      .from('water_logs')
      .select('amount_ml')
      .eq('user_id', uid)
      .gte('logged_at', startIso)
      .lt('logged_at', endIso);

    if (waterErr) {
      setErrorMsg(`Ошибка загрузки воды: ${waterErr.message}`);
    } else {
      const sumMl = (water ?? []).reduce((sum, item) => sum + Math.max(0, Number(item.amount_ml) || 0), 0);
      setTotalWater(sumMl);
    }
  }, []);

  const loadRecipes = useCallback(async (uid: string) => {
    const { data: allRecipes, error: recErr } = await supabase
      .from('recipes')
      .select('*')
      .or(`is_published.eq.true,author_id.eq.${uid}`)
      .order('created_at', { ascending: false });

    if (recErr) {
      setErrorMsg(`Ошибка загрузки рецептов: ${recErr.message}`);
    } else {
      setRecipes(allRecipes ?? []);
    }

    const { data: saved, error: savedErr } = await supabase
      .from('saved_items')
      .select('item_id')
      .eq('user_id', uid)
      .eq('item_type', 'recipe');

    if (!savedErr) {
      setSavedRecipeIds((saved ?? []).map((s) => s.item_id));
    }
  }, []);

  useEffect(() => {
    const savedId = localStorage.getItem('embody_user_id');
    resetNutritionState();

    if (savedId) {
      setUserId(savedId);
      loadUserData(savedId);
      loadTodayLogs(savedId);
      loadRecipes(savedId);
    } else {
      setUserId(null);
    }
  }, [loadUserData, loadTodayLogs, loadRecipes, resetNutritionState]);

  useEffect(() => {
    const trimmed = productInput.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/products?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          setSuggestions([]);
          setIsSearching(false);
          return;
        }
        const data = await res.json();
        setSuggestions(Array.isArray(data.products) ? data.products : []);
        setShowSuggestions(true);
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setSuggestions([]);
        }
      } finally {
        setIsSearching(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [productInput]);

  const handleSelectSuggestion = (item: SuggestedProduct) => {
    setCurrentSelectedProduct(item);
    setProductInput(item.brands ? `${item.title} (${item.brands})` : item.title);
    setShowSuggestions(false);
  };

  const handleSaveCustomProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomMsg('');

    const kcal = Number(customKcal);
    const prot = Number(customProt) || 0;
    const fat = Number(customFat) || 0;
    const carb = Number(customCarb) || 0;

    if (!customTitle.trim() || !Number.isFinite(kcal) || kcal < 0 || kcal > 900) {
      setCustomMsg('Укажите корректное название и калории (от 0 до 900 ккал на 100 г).');
      return;
    }

    const { data, error } = await supabase
      .from('products')
      .insert([
        {
          title: customTitle.trim(),
          calories_per_100g: kcal,
          proteins_per_100g: Math.max(0, prot),
          fats_per_100g: Math.max(0, fat),
          carbs_per_100g: Math.max(0, carb),
        },
      ])
      .select()
      .single();

    if (error) {
      setCustomMsg(`Ошибка: ${error.message}`);
    } else if (data) {
      handleSelectSuggestion({
        code: data.id,
        title: data.title,
        brands: 'Пользовательский',
        calories: Number(data.calories_per_100g),
        proteins: Number(data.proteins_per_100g),
        fats: Number(data.fats_per_100g),
        carbs: Number(data.carbs_per_100g),
      });
      setShowAddCustomModal(false);
      setCustomTitle('');
      setCustomKcal('');
      setCustomProt('');
      setCustomFat('');
      setCustomCarb('');
      setCustomMsg('');
    }
  };

  const handleAddIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSelectedProduct) {
      setErrorMsg('Сначала выберите продукт из списка или добавьте свой.');
      return;
    }

    const grams = Number(currentWeight);
    if (!Number.isFinite(grams) || grams <= 0 || grams > 5000) {
      setErrorMsg('Вес ингредиента должен быть от 1 до 5000 г.');
      return;
    }

    setErrorMsg('');
    const methodObj = COOKING_METHODS.find((m) => m.label === currentMethod) || COOKING_METHODS[0];

    const rawKcal = (Math.max(0, Number(currentSelectedProduct.calories) || 0) * grams) / 100;
    const cookingExtra = (methodObj.extraKcalPer100g * grams) / 100;
    const cals = Math.round(rawKcal * methodObj.multiplier + cookingExtra);
    const prots = Number(((Math.max(0, Number(currentSelectedProduct.proteins) || 0) * grams) / 100).toFixed(2));
    const fats = Number(
      ((Math.max(0, Number(currentSelectedProduct.fats) || 0) * grams) / 100 + cookingExtra / 9).toFixed(2)
    );
    const carbs = Number(((Math.max(0, Number(currentSelectedProduct.carbs) || 0) * grams) / 100).toFixed(2));

    const newIng: IngredientItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: currentSelectedProduct.brands
        ? `${currentSelectedProduct.title} (${currentSelectedProduct.brands})`
        : currentSelectedProduct.title,
      weightG: grams,
      cookingMethod: currentMethod,
      calories: cals,
      proteins: prots,
      fats,
      carbs,
    };

    setIngredients((prev) => [...prev, newIng]);
    setCurrentSelectedProduct(null);
    setProductInput('');
    setCurrentWeight('100');
  };

  const handleRemoveIngredient = (id: string) => {
    setIngredients((prev) => prev.filter((i) => i.id !== id));
  };

  const totalDishCalories = ingredients.reduce((sum, i) => sum + i.calories, 0);
  const totalDishProteins = ingredients.reduce((sum, i) => sum + i.proteins, 0);
  const totalDishFats = ingredients.reduce((sum, i) => sum + i.fats, 0);
  const totalDishCarbs = ingredients.reduce((sum, i) => sum + i.carbs, 0);
  const totalDishWeight = ingredients.reduce((sum, i) => sum + i.weightG, 0);

  const handleSaveCompleteDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || ingredients.length === 0 || !dishTitle.trim()) return;

    setLoading(true);
    setStatusMsg('');
    setErrorMsg('');

    let createdRecipeId: string | null = null;

    if (saveToMyDishes || publishAsRecipe) {
      const { data: recipeData, error: recipeErr } = await supabase
        .from('recipes')
        .insert([
          {
            author_id: userId,
            title: dishTitle.trim(),
            category: publishAsRecipe ? recipeCategory : 'Мои блюда',
            image_url: publishAsRecipe && recipeImageUrl.trim() ? recipeImageUrl.trim() : null,
            cooking_method: `${ingredients.map((i) => `${i.title} (${i.weightG}г)`).join(', ')}. ${recipeDescription.trim()}`,
            total_calories: totalDishCalories,
            total_proteins: Number(totalDishProteins.toFixed(1)),
            total_fats: Number(totalDishFats.toFixed(1)),
            total_carbs: Number(totalDishCarbs.toFixed(1)),
            is_published: publishAsRecipe,
          },
        ])
        .select('id')
        .single();

      if (recipeErr) {
        setErrorMsg(`Ошибка сохранения рецепта: ${recipeErr.message}`);
        setLoading(false);
        return;
      }
      if (recipeData) {
        createdRecipeId = recipeData.id;
      }
    }

    const { error } = await supabase.from('food_logs').insert([
      {
        user_id: userId,
        recipe_id: createdRecipeId,
        product_name: dishTitle.trim(),
        weight_g: Math.max(1, Math.round(totalDishWeight)),
        calories: Math.max(0, Math.round(totalDishCalories)),
        proteins: Number(totalDishProteins.toFixed(1)),
        fats: Number(totalDishFats.toFixed(1)),
        carbs: Number(totalDishCarbs.toFixed(1)),
      },
    ]);

    if (error) {
      setErrorMsg(`Ошибка записи в дневник: ${error.message}`);
    } else {
      setStatusMsg('Блюдо успешно добавлено в дневник!');
      setDishTitle('');
      setIngredients([]);
      setRecipeDescription('');
      setRecipeImageUrl('');
      await Promise.all([loadTodayLogs(userId), loadRecipes(userId)]);
    }
    setLoading(false);
  };

  const handleEatRecipe = async (recipe: Recipe) => {
    if (!userId) return;
    setErrorMsg('');

    const { error } = await supabase.from('food_logs').insert([
      {
        user_id: userId,
        recipe_id: recipe.id,
        product_name: recipe.title,
        weight_g: 250,
        calories: Math.max(0, Number(recipe.total_calories) || 0),
        proteins: Math.max(0, Number(recipe.total_proteins ?? 0)),
        fats: Math.max(0, Number(recipe.total_fats ?? 0)),
        carbs: Math.max(0, Number(recipe.total_carbs ?? 0)),
      },
    ]);

    if (error) {
      setErrorMsg(`Ошибка добавления блюда в дневник: ${error.message}`);
      return;
    }

    await loadTodayLogs(userId);
    setActiveSubTab('diary');
  };

  const toggleSaveRecipe = async (recipeId: string) => {
    if (!userId) return;
    setErrorMsg('');

    if (savedRecipeIds.includes(recipeId)) {
      const { error } = await supabase
        .from('saved_items')
        .delete()
        .eq('user_id', userId)
        .eq('item_type', 'recipe')
        .eq('item_id', recipeId);

      if (!error) {
        setSavedRecipeIds((prev) => prev.filter((id) => id !== recipeId));
      } else {
        setErrorMsg(`Ошибка удаления из сохранённого: ${error.message}`);
      }
    } else {
      const { error } = await supabase
        .from('saved_items')
        .insert([{ user_id: userId, item_type: 'recipe', item_id: recipeId }]);

      if (!error) {
        setSavedRecipeIds((prev) => [...prev, recipeId]);
      } else {
        setErrorMsg(`Ошибка сохранения: ${error.message}`);
      }
    }
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    if (!userId) return;
    if (!confirm('Вы уверены, что хотите удалить это блюдо?')) return;

    setErrorMsg('');
    const { error: delErr } = await supabase
      .from('recipes')
      .delete()
      .eq('id', recipeId)
      .eq('author_id', userId);

    if (delErr) {
      setErrorMsg(`Ошибка удаления рецепта: ${delErr.message}`);
      return;
    }

    await supabase
      .from('saved_items')
      .delete()
      .eq('user_id', userId)
      .eq('item_type', 'recipe')
      .eq('item_id', recipeId);

    await loadRecipes(userId);
  };

  const handleDeleteLog = async (id: string) => {
    if (!userId) return;
    setErrorMsg('');

    const { error } = await supabase.from('food_logs').delete().eq('id', id).eq('user_id', userId);
    if (error) {
      setErrorMsg(`Ошибка удаления записи: ${error.message}`);
      return;
    }

    await loadTodayLogs(userId);
  };

  const handleAddWater = async (ml: number) => {
    if (!userId || ml <= 0 || ml > 5000) return;
    setErrorMsg('');

    const { error } = await supabase.from('water_logs').insert([{ user_id: userId, amount_ml: ml }]);
    if (error) {
      setErrorMsg(`Ошибка добавления воды: ${error.message}`);
      return;
    }

    await loadTodayLogs(userId);
  };

  const safeWaterTarget = Math.max(250, Number(waterTarget) || DEFAULT_WATER_TARGET);
  const waterPercent = Math.min(100, Math.max(0, Math.round((totalWater / safeWaterTarget) * 100)));

  const filteredRecipes = recipes.filter((r) => {
    if (selectedCategory === 'Все') return r.is_published || r.author_id === userId;
    if (selectedCategory === 'Мои блюда') return r.author_id === userId || savedRecipeIds.includes(r.id);
    return r.is_published && r.category === selectedCategory;
  });

  const totalCaloriesToday = foodLogs.reduce((sum, l) => sum + (Number(l.calories) || 0), 0);
  const totalProtein = foodLogs.reduce((sum, l) => sum + (Number(l.proteins) || 0), 0);
  const totalFat = foodLogs.reduce((sum, l) => sum + (Number(l.fats) || 0), 0);
  const totalCarbs = foodLogs.reduce((sum, l) => sum + (Number(l.carbs) || 0), 0);

  const bCal = totalProtein * 4;
  const fCal = totalFat * 9;
  const cCal = totalCarbs * 4;
  const totalMacroCal = bCal + fCal + cCal;

  const bDeg = totalMacroCal > 0 ? (bCal / totalMacroCal) * 360 : 0;
  const fDeg = totalMacroCal > 0 ? (fCal / totalMacroCal) * 360 : 0;
  const hasMacros = totalMacroCal > 0;

  const cardStyle: React.CSSProperties = {
    background: md3.surface,
    padding: '2rem',
    borderRadius: md3.radius,
    border: `1px solid ${md3.border}`,
    boxShadow: '0 8px 24px rgba(56, 102, 65, 0.04)',
    minWidth: 0,
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.8rem 1rem',
    borderRadius: '12px',
    border: `1px solid ${md3.border}`,
    background: md3.bg,
    color: md3.textMain,
    fontSize: '1rem',
    outline: 'none',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
  };

  const primaryButtonStyle: React.CSSProperties = {
    background: md3.primary,
    color: md3.onPrimary,
    padding: '0.8rem 1.5rem',
    borderRadius: '12px',
    border: 'none',
    fontWeight: 600,
    fontSize: '0.95rem',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    transition: 'opacity 0.2s',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.8rem',
    fontWeight: 600,
    marginBottom: '0.4rem',
    color: md3.textMuted,
  };

  return (
    <div
      className="embody-nutrition-wrapper"
      style={{
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        background: md3.bg,
        padding: '1rem',
        borderRadius: '36px',
      }}
    >
      <div style={{ marginBottom: '1.5rem', padding: '0 0.5rem' }}>
        <h1 style={{ margin: '0 0 0.5rem 0', fontSize: '1.85rem', color: md3.textMain, fontWeight: 700 }}>
          🍽️ Питание и рецепты
        </h1>
        <p style={{ margin: 0, color: md3.textMuted, fontSize: '0.95rem' }}>
          Веди дневник питания, следи за водой и находи новые блюда
        </p>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: '0.9rem 1.2rem',
            marginBottom: '1.25rem',
            borderRadius: '14px',
            background: '#fee2e2',
            color: '#b91c1c',
            fontSize: '0.9rem',
            fontWeight: 500,
          }}
        >
          {errorMsg}
        </div>
      )}

      <div
        className="embody-nutrition-tabs"
        style={{
          display: 'flex',
          gap: '0.4rem',
          background: md3.surface,
          padding: '0.45rem',
          borderRadius: '20px',
          border: `1px solid ${md3.border}`,
          width: 'fit-content',
          maxWidth: '100%',
          margin: '0 auto 1.75rem auto',
          boxSizing: 'border-box',
        }}
      >
        {[
          { id: 'diary', label: '🍽️ Дневник' },
          { id: 'water', label: '💧 Вода' },
          { id: 'recipes', label: '📖 Рецепты' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id as 'diary' | 'water' | 'recipes')}
            style={{
              padding: '0.6rem 1.35rem',
              borderRadius: '16px',
              border: 'none',
              fontWeight: 600,
              fontSize: '0.9rem',
              cursor: 'pointer',
              transition: 'all 0.2s',
              background: activeSubTab === tab.id ? md3.primary : 'transparent',
              color: activeSubTab === tab.id ? md3.onPrimary : md3.textMuted,
              whiteSpace: 'nowrap',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeSubTab === 'diary' && (
        <div
          className="embody-nutrition-diary-grid embody-bento-grid"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.5rem' }}
        >
          <div className="embody-span-8 embody-nutrition-card" style={cardStyle}>
            <h3 style={{ margin: '0 0 1.25rem 0', color: md3.textMain, fontSize: '1.35rem', fontWeight: 700 }}>
              Конструктор блюда
            </h3>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={labelStyle}>Название приёма пищи</label>
              <input
                type="text"
                value={dishTitle}
                onChange={(e) => setDishTitle(e.target.value)}
                placeholder="Например: Завтрак (омлет с кашей)"
                style={inputStyle}
              />
            </div>

            <div
              className="embody-nutrition-card"
              style={{
                background: md3.bg,
                padding: '1.35rem',
                borderRadius: '16px',
                marginBottom: '1.25rem',
                border: `1px solid ${md3.border}`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  marginBottom: '1rem',
                }}
              >
                <h4 style={{ margin: 0, fontSize: '1rem', color: md3.textMain, fontWeight: 600 }}>Ингредиенты</h4>
                <button
                  type="button"
                  onClick={() => setShowAddCustomModal(true)}
                  style={{
                    background: md3.primaryContainer,
                    color: md3.primary,
                    border: 'none',
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  + Свой продукт
                </button>
              </div>

              <div style={{ position: 'relative', marginBottom: '1rem' }}>
                <input
                  type="text"
                  value={productInput}
                  onChange={(e) => {
                    setProductInput(e.target.value);
                    setCurrentSelectedProduct(null);
                    setShowSuggestions(true);
                  }}
                  placeholder="Поиск продукта (например: яйцо, овсянка)..."
                  style={inputStyle}
                />
                {isSearching && (
                  <div style={{ fontSize: '0.8rem', color: md3.primary, marginTop: '0.4rem', fontWeight: 500 }}>
                    🔍 Поиск...
                  </div>
                )}

                {showSuggestions && suggestions.length > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      zIndex: 20,
                      background: md3.surface,
                      border: `1px solid ${md3.border}`,
                      borderRadius: '12px',
                      boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
                      maxHeight: '220px',
                      overflowY: 'auto',
                      marginTop: '0.5rem',
                    }}
                  >
                    {suggestions.map((item) => (
                      <div
                        key={item.code}
                        onClick={() => handleSelectSuggestion(item)}
                        style={{
                          padding: '0.8rem 1rem',
                          borderBottom: `1px solid ${md3.border}`,
                          cursor: 'pointer',
                          transition: 'background 0.2s',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = md3.bg)}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      >
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: md3.textMain }}>
                          {item.title} {item.brands && `(${item.brands})`}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: md3.textMuted, marginTop: '0.2rem' }}>
                          {item.calories} ккал • Б:{item.proteins} • Ж:{item.fats} • У:{item.carbs}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div
                className="embody-nutrition-ing-row"
                style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: '1rem', alignItems: 'end' }}
              >
                <div>
                  <label style={{ ...labelStyle, fontSize: '0.78rem' }}>Вес (г)</label>
                  <input
                    type="number"
                    value={currentWeight}
                    onChange={(e) => setCurrentWeight(e.target.value)}
                    min="1"
                    max="5000"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ ...labelStyle, fontSize: '0.78rem' }}>Обработка</label>
                  <select
                    value={currentMethod}
                    onChange={(e) => setCurrentMethod(e.target.value)}
                    style={{ ...inputStyle, cursor: 'pointer' }}
                  >
                    {COOKING_METHODS.map((m) => (
                      <option key={m.label} value={m.label}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddIngredient}
                  style={{ ...primaryButtonStyle, minHeight: '44px', padding: '0 1.25rem', width: '100%' }}
                >
                  Добавить
                </button>
              </div>
            </div>

            {ingredients.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {ingredients.map((ing) => (
                    <div
                      key={ing.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.8rem 1rem',
                        background: md3.bg,
                        borderRadius: '12px',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ color: md3.textMain, fontSize: '0.95rem', wordBreak: 'break-word' }}>
                          {ing.title}
                        </strong>
                        <div style={{ fontSize: '0.8rem', color: md3.textMuted, marginTop: '0.2rem' }}>
                          {ing.weightG} г • {ing.cookingMethod} •{' '}
                          <span style={{ color: md3.primary, fontWeight: 600 }}>{ing.calories} ккал</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveIngredient(ing.id)}
                        style={{
                          background: 'transparent',
                          color: '#d97706',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '1.2rem',
                          flexShrink: 0,
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    background: md3.primaryContainer,
                    padding: '1rem',
                    borderRadius: '12px',
                    marginTop: '1rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                  }}
                >
                  <span style={{ color: md3.primary, fontWeight: 700 }}>Итого в блюде:</span>
                  <span style={{ color: md3.primary, fontWeight: 700, fontSize: '1.05rem' }}>
                    {totalDishCalories} ккал{' '}
                    <span style={{ fontSize: '0.85rem', opacity: 0.85 }}>
                      (Б: {totalDishProteins.toFixed(1)} • Ж: {totalDishFats.toFixed(1)} • У:{' '}
                      {totalDishCarbs.toFixed(1)})
                    </span>
                  </span>
                </div>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.8rem',
                marginBottom: '1.25rem',
                padding: '1rem',
                background: md3.bg,
                borderRadius: '12px',
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', cursor: 'pointer', fontSize: '0.9rem', color: md3.textMain }}>
                <input
                  type="checkbox"
                  checked={saveToMyDishes}
                  onChange={(e) => setSaveToMyDishes(e.target.checked)}
                  style={{ width: '18px', height: '18px', accentColor: md3.primary, flexShrink: 0 }}
                />
                <span>
                  Сохранить в <strong>«Мои блюда»</strong>
                </span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', cursor: 'pointer', fontSize: '0.9rem', color: md3.textMain }}>
                <input
                  type="checkbox"
                  checked={publishAsRecipe}
                  onChange={(e) => setPublishAsRecipe(e.target.checked)}
                  style={{ width: '18px', height: '18px', accentColor: md3.primary, flexShrink: 0 }}
                />
                <span>
                  Опубликовать как <strong>рецепт</strong>
                </span>
              </label>

              {publishAsRecipe && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', marginTop: '0.5rem' }}>
                  <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
                    <select
                      value={recipeCategory}
                      onChange={(e) => setRecipeCategory(e.target.value)}
                      style={{ ...inputStyle, flex: 1, minWidth: '140px' }}
                    >
                      <option value="Завтраки">Завтраки</option>
                      <option value="Обеды">Обеды</option>
                      <option value="Ужины">Ужины</option>
                      <option value="Перекусы">Перекусы</option>
                    </select>
                    <input
                      type="url"
                      value={recipeImageUrl}
                      onChange={(e) => setRecipeImageUrl(e.target.value)}
                      placeholder="Ссылка на фото"
                      style={{ ...inputStyle, flex: 2, minWidth: '180px' }}
                    />
                  </div>
                  <input
                    type="text"
                    value={recipeDescription}
                    onChange={(e) => setRecipeDescription(e.target.value)}
                    placeholder="Описание рецепта..."
                    style={inputStyle}
                  />
                </div>
              )}
            </div>

            {statusMsg && (
              <div
                style={{
                  padding: '1rem',
                  marginBottom: '1rem',
                  borderRadius: '12px',
                  background: '#dcfce7',
                  color: '#166534',
                  fontSize: '0.9rem',
                  fontWeight: 500,
                }}
              >
                {statusMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveCompleteDish}
              disabled={loading || !userId || ingredients.length === 0 || !dishTitle.trim()}
              style={{
                ...primaryButtonStyle,
                width: '100%',
                padding: '1rem',
                opacity: !userId || ingredients.length === 0 || !dishTitle.trim() ? 0.6 : 1,
              }}
            >
              {loading ? 'Сохранение...' : 'Записать в дневник ✅'}
            </button>
          </div>

          <div className="embody-span-4" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0 }}>
            <div
              className="embody-nutrition-card"
              style={{
                ...cardStyle,
                background: `linear-gradient(135deg, ${md3.surface} 0%, ${md3.primaryContainer} 150%)`,
                textAlign: 'center',
              }}
            >
              <h3 style={{ margin: '0 0 1.25rem 0', color: md3.textMain, fontSize: '1.1rem', fontWeight: 700 }}>
                Сегодня
              </h3>

              <div
                style={{
                  width: '190px',
                  height: '190px',
                  borderRadius: '50%',
                  background: hasMacros
                    ? `conic-gradient(${md3.primary} 0deg ${bDeg}deg, #d97706 ${bDeg}deg ${bDeg + fDeg}deg, #4d7c0f ${bDeg + fDeg}deg 360deg)`
                    : md3.surfaceVariant,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 15px 35px rgba(56, 102, 65, 0.15)',
                  margin: '0 auto 1.25rem auto',
                }}
              >
                <div
                  style={{
                    width: '160px',
                    height: '160px',
                    background: md3.surface,
                    borderRadius: '50%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.05)',
                  }}
                >
                  <span style={{ fontSize: '1.9rem', fontWeight: 800, color: md3.textMain, lineHeight: 1.1 }}>
                    {totalCaloriesToday}
                  </span>
                  <span style={{ fontSize: '0.8rem', color: md3.textMuted, fontWeight: 500, marginTop: '0.2rem' }}>
                    ккал съедено
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', textAlign: 'left' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '0.6rem 0.9rem',
                    background: md3.surface,
                    borderRadius: '10px',
                    border: `1px solid ${md3.border}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: md3.primary }} />
                    <span style={{ fontSize: '0.85rem', color: md3.textMain, fontWeight: 600 }}>Белки</span>
                  </div>
                  <strong style={{ fontSize: '0.85rem', color: md3.textMain }}>{totalProtein.toFixed(0)} г</strong>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '0.6rem 0.9rem',
                    background: md3.surface,
                    borderRadius: '10px',
                    border: `1px solid ${md3.border}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#d97706' }} />
                    <span style={{ fontSize: '0.85rem', color: md3.textMain, fontWeight: 600 }}>Жиры</span>
                  </div>
                  <strong style={{ fontSize: '0.85rem', color: md3.textMain }}>{totalFat.toFixed(0)} г</strong>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '0.6rem 0.9rem',
                    background: md3.surface,
                    borderRadius: '10px',
                    border: `1px solid ${md3.border}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#4d7c0f' }} />
                    <span style={{ fontSize: '0.85rem', color: md3.textMain, fontWeight: 600 }}>Углеводы</span>
                  </div>
                  <strong style={{ fontSize: '0.85rem', color: md3.textMain }}>{totalCarbs.toFixed(0)} г</strong>
                </div>
              </div>
            </div>

            <div className="embody-nutrition-card" style={{ ...cardStyle, background: md3.surface }}>
              <h4 style={{ margin: '0 0 1rem 0', color: md3.textMain, fontSize: '0.95rem', fontWeight: 700 }}>
                Итоги дня
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.85rem', color: md3.textMuted }}>Приёмов пищи</span>
                  <strong style={{ color: md3.textMain, fontSize: '0.9rem' }}>{foodLogs.length}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.85rem', color: md3.textMuted }}>Вода</span>
                  <strong style={{ color: '#3b82f6', fontSize: '0.9rem' }}>
                    {totalWater} / {safeWaterTarget} мл
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className="embody-span-12 embody-nutrition-card" style={cardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.25rem',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <h3 style={{ margin: 0, color: md3.textMain, fontSize: '1.25rem', fontWeight: 700 }}>
                Съедено сегодня
              </h3>
              <span
                style={{
                  fontSize: '0.8rem',
                  color: md3.textMuted,
                  background: md3.surfaceVariant,
                  padding: '0.4rem 0.8rem',
                  borderRadius: '8px',
                  fontWeight: 500,
                }}
              >
                Приёмов: {foodLogs.length}
              </span>
            </div>

            {foodLogs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem 1.25rem', background: md3.bg, borderRadius: '16px' }}>
                <div style={{ fontSize: '2.2rem', marginBottom: '0.5rem' }}>🍽️</div>
                <p style={{ color: md3.textMuted, fontSize: '0.95rem', margin: 0 }}>
                  Пока ничего не добавлено. Собери первое блюдо выше ☝️
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
                {foodLogs.map((log, index) => (
                  <div
                    key={log.id}
                    style={{
                      padding: '1.25rem',
                      background: index === 0 ? md3.primaryContainer : md3.bg,
                      borderRadius: '20px',
                      border: `1px solid ${index === 0 ? md3.primary : md3.border}`,
                      position: 'relative',
                    }}
                  >
                    {index === 0 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '-10px',
                          right: '15px',
                          background: md3.primary,
                          color: md3.onPrimary,
                          fontSize: '0.7rem',
                          padding: '0.25rem 0.7rem',
                          borderRadius: '10px',
                          fontWeight: 700,
                        }}
                      >
                        Последнее
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: '0.75rem',
                        gap: '0.5rem',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <h4
                          style={{
                            margin: '0 0 0.25rem 0',
                            color: md3.textMain,
                            fontSize: '1rem',
                            fontWeight: 700,
                            wordBreak: 'break-word',
                          }}
                        >
                          {log.product_name}
                        </h4>
                        <span style={{ fontSize: '0.8rem', color: md3.textMuted }}>{log.weight_g} г</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteLog(log.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '1rem',
                          opacity: 0.7,
                          flexShrink: 0,
                        }}
                        title="Удалить"
                      >
                        🗑️
                      </button>
                    </div>

                    <div
                      style={{
                        fontSize: '1.25rem',
                        fontWeight: 800,
                        color: md3.textMain,
                        marginBottom: '0.75rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <span style={{ color: '#d97706', fontSize: '1rem' }}>🔥</span>
                      {log.calories}{' '}
                      <span style={{ fontSize: '0.85rem', color: md3.textMuted, fontWeight: 500 }}>ккал</span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        gap: '0.8rem',
                        flexWrap: 'wrap',
                        fontSize: '0.8rem',
                        color: md3.textMuted,
                        padding: '0.6rem 0 0 0',
                        borderTop: `1px solid ${md3.border}`,
                      }}
                    >
                      <span>
                        Б: <strong style={{ color: md3.textMain }}>{log.proteins}</strong>
                      </span>
                      <span>
                        Ж: <strong style={{ color: md3.textMain }}>{log.fats}</strong>
                      </span>
                      <span>
                        У: <strong style={{ color: md3.textMain }}>{log.carbs}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showAddCustomModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(30, 37, 30, 0.4)',
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            className="embody-nutrition-modal"
            style={{
              background: md3.surface,
              padding: '2rem',
              borderRadius: '24px',
              width: '100%',
              maxWidth: '450px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
              boxSizing: 'border-box',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem 0', color: md3.textMain, fontSize: '1.35rem', fontWeight: 700 }}>
              ➕ Свой продукт
            </h3>
            <p style={{ fontSize: '0.85rem', color: md3.textMuted, marginBottom: '1.25rem' }}>
              Укажи КБЖУ на 100 грамм продукта.
            </p>

            <form onSubmit={handleSaveCustomProduct} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Название</label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  required
                  placeholder="Например: Домашний блинчик"
                  style={inputStyle}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.8rem' }}>
                <div>
                  <label style={labelStyle}>Калории (ккал)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="900"
                    value={customKcal}
                    onChange={(e) => setCustomKcal(e.target.value)}
                    required
                    placeholder="200"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Белки (г)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={customProt}
                    onChange={(e) => setCustomProt(e.target.value)}
                    placeholder="10"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Жиры (г)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={customFat}
                    onChange={(e) => setCustomFat(e.target.value)}
                    placeholder="5"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Углеводы (г)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={customCarb}
                    onChange={(e) => setCustomCarb(e.target.value)}
                    placeholder="25"
                    style={inputStyle}
                  />
                </div>
              </div>

              {customMsg && <div style={{ color: '#b91c1c', fontSize: '0.85rem', fontWeight: 500 }}>{customMsg}</div>}

              <div style={{ display: 'flex', gap: '0.8rem', marginTop: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setShowAddCustomModal(false)}
                  style={{
                    flex: 1,
                    padding: '0.8rem',
                    background: md3.bg,
                    color: md3.textMain,
                    border: 'none',
                    borderRadius: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Отмена
                </button>
                <button type="submit" style={{ ...primaryButtonStyle, flex: 1 }}>
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeSubTab === 'water' && (
        <div
          className="embody-nutrition-card"
          style={{
            ...cardStyle,
            maxWidth: '600px',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            padding: '2.25rem 1.25rem',
          }}
        >
          <h3 style={{ margin: '0 0 0.5rem 0', color: md3.textMain, fontSize: '1.5rem', fontWeight: 700 }}>
            💧 Водный баланс
          </h3>
          <p style={{ color: md3.textMuted, fontSize: '0.95rem', marginBottom: '1.75rem' }}>
            Твоя норма: {safeWaterTarget} мл в день
          </p>

          <div
            style={{
              width: '210px',
              height: '210px',
              borderRadius: '50%',
              background: `conic-gradient(${md3.primary} ${waterPercent * 3.6}deg, ${md3.surfaceVariant} 0deg)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 15px 35px rgba(56, 102, 65, 0.15)',
              marginBottom: '1.75rem',
            }}
          >
            <div
              style={{
                width: '182px',
                height: '182px',
                background: md3.surface,
                borderRadius: '50%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.05)',
              }}
            >
              <span style={{ fontSize: '2.3rem', fontWeight: 800, color: md3.textMain }}>{waterPercent}%</span>
              <span style={{ fontSize: '0.95rem', color: md3.textMuted, fontWeight: 500 }}>{totalWater} мл</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              onClick={() => handleAddWater(200)}
              style={{ ...primaryButtonStyle, borderRadius: '50px', padding: '0.75rem 1.5rem' }}
            >
              + 200 мл
            </button>
            <button
              type="button"
              onClick={() => handleAddWater(250)}
              style={{ ...primaryButtonStyle, borderRadius: '50px', padding: '0.75rem 1.5rem' }}
            >
              + 250 мл
            </button>
            <button
              type="button"
              onClick={() => handleAddWater(500)}
              style={{ ...primaryButtonStyle, borderRadius: '50px', padding: '0.75rem 1.5rem' }}
            >
              + 500 мл
            </button>
          </div>
        </div>
      )}

      {activeSubTab === 'recipes' && (
        <div className="embody-nutrition-card" style={cardStyle}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.5rem',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <h3 style={{ margin: 0, color: md3.textMain, fontSize: '1.35rem', fontWeight: 700 }}>
              📖 Коллекция рецептов
            </h3>

            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              {RECIPE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  style={{
                    padding: '0.45rem 1rem',
                    borderRadius: '20px',
                    border: `1px solid ${selectedCategory === cat ? md3.primary : md3.border}`,
                    cursor: 'pointer',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    background: selectedCategory === cat ? md3.primary : md3.surface,
                    color: selectedCategory === cat ? md3.onPrimary : md3.textMuted,
                    transition: 'all 0.2s',
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredRecipes.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 1.25rem', background: md3.bg, borderRadius: '16px' }}>
              <p style={{ color: md3.textMuted, fontSize: '0.95rem', margin: 0 }}>
                В этой категории пока нет блюд.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1.25rem' }}>
              {filteredRecipes.map((recipe) => {
                const isSaved = savedRecipeIds.includes(recipe.id);
                const isMyRecipe = recipe.author_id === userId;
                return (
                  <div
                    key={recipe.id}
                    style={{
                      border: `1px solid ${md3.border}`,
                      borderRadius: '20px',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      background: md3.surface,
                      transition: 'transform 0.2s',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
                    }}
                  >
                    {recipe.image_url ? (
                      <img
                        src={recipe.image_url}
                        alt={recipe.title}
                        style={{ width: '100%', height: '170px', objectFit: 'cover' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '130px',
                          background: md3.bg,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '2.3rem',
                        }}
                      >
                        🍽️
                      </div>
                    )}
                    <div style={{ padding: '1.1rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            background: md3.primaryContainer,
                            color: md3.primary,
                            padding: '0.25rem 0.7rem',
                            borderRadius: '12px',
                            fontWeight: 700,
                            display: 'inline-block',
                            marginBottom: '0.65rem',
                          }}
                        >
                          {recipe.category}
                        </span>
                        <h4 style={{ margin: '0 0 0.45rem 0', color: md3.textMain, fontSize: '1.05rem', fontWeight: 700 }}>
                          {recipe.title}
                        </h4>
                        <p
                          style={{
                            fontSize: '0.85rem',
                            color: md3.textMuted,
                            margin: '0 0 0.9rem 0',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {recipe.cooking_method || 'Вкусный и полезный рецепт'}
                        </p>
                      </div>

                      <div>
                        <div
                          style={{
                            fontSize: '0.95rem',
                            fontWeight: 700,
                            color: md3.textMain,
                            marginBottom: '0.9rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                          }}
                        >
                          <span style={{ color: '#d97706' }}>🔥</span> {recipe.total_calories} ккал
                        </div>

                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleEatRecipe(recipe)}
                            style={{
                              flex: 1,
                              padding: '0.6rem',
                              background: md3.primary,
                              color: md3.onPrimary,
                              border: 'none',
                              borderRadius: '10px',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            + В дневник
                          </button>

                          {!isMyRecipe && (
                            <button
                              type="button"
                              onClick={() => toggleSaveRecipe(recipe.id)}
                              style={{
                                width: '38px',
                                height: '38px',
                                background: isSaved ? '#fef3c7' : md3.bg,
                                color: isSaved ? '#d97706' : md3.textMuted,
                                border: `1px solid ${md3.border}`,
                                borderRadius: '10px',
                                fontSize: '1rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {isSaved ? '★' : '☆'}
                            </button>
                          )}

                          {isMyRecipe && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRecipe(recipe.id)}
                              style={{
                                width: '38px',
                                height: '38px',
                                background: '#fee2e2',
                                color: '#b91c1c',
                                border: 'none',
                                borderRadius: '10px',
                                fontSize: '1rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
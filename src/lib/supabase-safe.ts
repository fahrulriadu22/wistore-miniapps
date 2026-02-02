import { supabase } from '@/integrations/supabase/client';

export const safeInsert = async (table: string, data: any, retryWithoutExtras = true) => {
  try {
    console.log(`Attempting to insert into ${table}:`, data);
    
    const result = await supabase
      .from(table)
      .insert([data])
      .select();
    
    if (result.error) {
      console.error(`Insert error for ${table}:`, result.error);
      
      // Jika error karena column not found, coba tanpa kolom bermasalah
      if (retryWithoutExtras && result.error.message.includes('column') && result.error.message.includes('not found')) {
        console.log('Retrying with simplified data...');
        
        // Identifikasi kolom bermasalah dari error message
        const columnMatch = result.error.message.match(/column "([^"]+)"/);
        const problematicColumn = columnMatch ? columnMatch[1] : null;
        
        if (problematicColumn) {
          // Hapus kolom bermasalah dari data
          const { [problematicColumn]: removed, ...cleanData } = data;
          console.log(`Removed problematic column: ${problematicColumn}`);
          
          return await safeInsert(table, cleanData, false); // Retry sekali saja
        }
      }
      
      throw result.error;
    }
    
    return result;
  } catch (error) {
    console.error(`Safe insert failed for ${table}:`, error);
    throw error;
  }
};

export const safeUpdate = async (table: string, data: any, match: { column: string; value: any }) => {
  try {
    console.log(`Attempting to update ${table} where ${match.column} = ${match.value}:`, data);
    
    const result = await supabase
      .from(table)
      .update(data)
      .eq(match.column, match.value)
      .select();
    
    if (result.error) {
      console.error(`Update error for ${table}:`, result.error);
      
      // Jika error column not found, remove that column
      if (result.error.message.includes('column') && result.error.message.includes('not found')) {
        const columnMatch = result.error.message.match(/column "([^"]+)"/);
        const problematicColumn = columnMatch ? columnMatch[1] : null;
        
        if (problematicColumn) {
          const { [problematicColumn]: removed, ...cleanData } = data;
          console.log(`Retrying update without column: ${problematicColumn}`);
          
          return await supabase
            .from(table)
            .update(cleanData)
            .eq(match.column, match.value)
            .select();
        }
      }
      
      throw result.error;
    }
    
    return result;
  } catch (error) {
    console.error(`Safe update failed for ${table}:`, error);
    throw error;
  }
};
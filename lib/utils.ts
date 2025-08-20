

// Funções para converter entre camelCase e snake_case
const toCamel = (s: string): string => {
  return s.replace(/([-_][a-z])/ig, ($1) => {
    return $1.toUpperCase()
      .replace('-', '')
      .replace('_', '');
  });
};

const toSnake = (s: string): string => {
  return s.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
};

const isObject = (o: any): o is Record<string, any> => {
  return o === Object(o) && !Array.isArray(o) && typeof o !== 'function';
};

export const keysToCamel = (o: any): any => {
  if (isObject(o)) {
    const n: { [key: string]: any } = {};
    Object.keys(o)
      .forEach((k) => {
        n[toCamel(k)] = keysToCamel(o[k]);
      });
    return n;
  } else if (Array.isArray(o)) {
    return o.map((i) => {
      return keysToCamel(i);
    });
  }
  return o;
};

export const keysToSnake = (o: any): any => {
    if (isObject(o)) {
        const n: { [key: string]: any } = {};
        Object.keys(o)
            .forEach((k) => {
                n[toSnake(k)] = keysToSnake(o[k]);
            });
        return n;
    } else if (Array.isArray(o)) {
        return o.map((i) => {
            return keysToSnake(i);
        });
    }
    return o;
};

export const parseSupabaseError = (error: any): string => {
    const rawMessage = String(error?.message || (typeof error === 'object' ? JSON.stringify(error) : error));
    
    console.error("Supabase Error:", error); // Log the full error for debugging

    if (rawMessage.includes('duplicate key value violates unique constraint')) {
        if (rawMessage.includes('customers_cpf_key')) return "Já existe um cliente com este CPF.";
        if (rawMessage.includes('customers_loyalty_card_key')) return "Já existe um cliente com este Cartão Fidelidade.";
        return "Já existe um registro com um valor que deve ser único.";
    }
    if (rawMessage.includes('violates foreign key constraint')) {
        if(rawMessage.includes('sale_items_product_id_fkey')) return "Não é possível excluir este produto pois ele está associado a vendas.";
        if(rawMessage.includes('sale_items_sale_id_fkey')) return "Não é possível excluir esta venda pois há itens associados.";
        if(rawMessage.includes('sales_customer_id_fkey')) return "Não é possível excluir este cliente pois ele possui vendas associadas.";
        if(rawMessage.includes('customer_history_customer_id_fkey')) return "Não é possível excluir este cliente pois ele possui histórico de pontos associado.";
        return "Não é possível realizar esta ação devido a registros associados.";
    }
    if (rawMessage.includes('new row violates row-level security policy')) {
        return "Ação não permitida. Verifique suas permissões.";
    }
    if (rawMessage.includes('Invalid login credentials')) {
        return "Email ou senha inválidos. Por favor, tente novamente.";
    }
    if (rawMessage.includes('Email not confirmed')) {
        return "Por favor, confirme seu e-mail antes de fazer login.";
    }

    // Default Supabase Functions error message
    if(rawMessage.includes('Function returned an error')){
        try {
            // Attempt to parse the detailed error message if it's JSON
            const details = JSON.parse(rawMessage.substring(rawMessage.indexOf('{')));
            return details.msg || "Ocorreu um erro na execução da função.";
        } catch(e) {
            return "Ocorreu um erro desconhecido na execução da função.";
        }
    }
    
    return rawMessage; // Fallback to the original message
}

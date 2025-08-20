import React from 'react';
import { Product } from '../types';

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product) => void;
}

const ProductCard: React.FC<ProductCardProps> = ({ product, onAddToCart }) => {
  return (
    <div className="bg-surface rounded-xl border border-border shadow-lg overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-primary/10 hover:shadow-2xl hover:-translate-y-1 hover:border-primary/30">
      <img className="w-full h-40 object-cover" src={product.imageUrl} alt={product.name} />
      <div className="p-4 flex-grow flex flex-col">
        <h4 className="text-lg font-semibold text-text-main">{product.name}</h4>
        <p className="text-sm text-text-muted flex-grow">{product.category}</p>
        <p className="mt-2 text-2xl font-bold text-primary">R$ {product.price.toFixed(2)}</p>
      </div>
      <button
        onClick={() => onAddToCart(product)}
        className="w-full bg-primary text-background font-bold py-3 px-4 hover:bg-primary-hover transition-colors duration-200"
      >
        Adicionar
      </button>
    </div>
  );
};

export default ProductCard;
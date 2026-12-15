/* TIENDA: enlaces de compra en Amazon.
   1) Pon tu ID de afiliado entre las comillas de `tag` (algo como 'minombre-21').
      Mientras esté vacío, los enlaces funcionan pero no generan comisión.
   2) Opcional: para llevar a un producto concreto en vez de a una búsqueda, añade
      su código ASIN en `productos`, con el nombre del modelo igual que sale en la web.
   3) Fotos de Amazon: solo se pueden usar las que da su API para afiliados. Cuando la
      tengas: 'Mepps Aglia': { asin: 'B000000000', foto: 'https://…' } */
window.SHOP = {
  tag: '',
  dominio: 'https://www.amazon.es',
  productos: {
    // 'Mepps Aglia': 'B000000000',
  }
};

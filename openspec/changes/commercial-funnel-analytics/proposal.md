# Commercial funnel analytics — #236

Entregar ocho eventos internos con un sink mínimo privado y atribución correlacionable. Las entidades comerciales/financieras actuales permanecen como autoridad; Purchase es una entrega externa opcional derivada de OrderConverted, nunca un estado interno ni una afirmación del navegador.

Dependencias #285 y #286 integradas. Política de venta acordada expresamente el 2026-10-07: alcance confirmado, pedido no cancelado y pagos reales confirmed positivos que alcancen deposit_amount, o total sin anticipo. Registrar agreed-payment-v1 y el valor cobrado al convertir sin crear nuevos estados. Excepciones administrativas no sustituyen pago real.

Contrato, payloads, privacidad, recuperación, métricas, CAPI opcional y rollback: [documentación operativa](../../../docs/commercial-analytics.md). Por decisión del propietario, se omiten cambios y pruebas de las demos Astro. La atribución desde una entrada directa a demo queda fuera de esta entrega.

Ampliación autorizada el 2026-10-08: CAPI Lead/Purchase con cola durable privada, consentimiento e IDs compartidos con Pixel. Activación y scheduler requieren configuración de producción; pruebas locales sin tráfico publicitario real.

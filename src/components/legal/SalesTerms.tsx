import Link from "next/link";
import type { LegalSeller } from "@/lib/legal/seller";
import { LegalPage, SicLink } from "./LegalPage";

export function SalesTerms({ seller }: { seller: LegalSeller }) {
  return <LegalPage eyebrow="Antes de comprar" lead="Condiciones de" accent="venta" effectiveDate={seller.effectiveDate}>
    <section><h2>Quién te vende</h2>
      <p>Novi es operado por <strong>{seller.name}</strong>. Para comprar debes ser mayor de edad.</p><ul>
      <li><strong>NIT:</strong> {seller.nit}</li>
      <li><strong>Dirección de notificaciones:</strong> {seller.address}, {seller.city}</li>
      <li><strong>Correo:</strong> <a href={`mailto:${seller.email}`}>{seller.email}</a></li>
      <li><strong>Teléfono y WhatsApp:</strong> <a href={seller.phone.url}>{seller.phone.label}</a></li></ul></section>
    <section><h2>Qué compras</h2>
      <p>Compras una invitación digital personalizada, a partir del diseño que elegiste, con los extras de tu pedido. Es un enlace para compartir, no un producto impreso. Las demos usan datos de ejemplo y pueden mostrar extras que se pagan aparte.</p></section>
    <section><h2>Precio y pago</h2>
      <p>Los precios están en pesos colombianos. {seller.vat ? "Incluyen IVA." : "Novi no es responsable de IVA."} Antes de pagar ves el resumen de tu pedido con el valor de la invitación, los extras y el total.</p>
      <p>Puedes pagar en línea con Wompi o por transferencia, si lo acordamos. Si acordamos un anticipo, empezamos con él y pagas el saldo antes de recibir el enlace final. Te confirmamos cada pago a más tardar al día siguiente.</p></section>
    <section><h2>Tus datos y tus fotos</h2>
      <p>Después del pago te damos acceso a un formulario para enviar los datos, los textos y las fotos. Revísalos bien, porque los usamos como los envías. Debes tener derecho a usar las fotos y la música, y el permiso de quienes aparecen. Si son menores de edad, debe autorizarlo su representante legal.</p></section>
    <section><h2>Entrega</h2>
      <p>Entregamos tu invitación en 1 a 2 días hábiles desde que recibimos el formulario completo y el pago acordado. Te enviamos el enlace por WhatsApp o por el medio que hayas elegido.</p>
      <p>Si no cumplimos ese plazo, puedes terminar la compra. Te devolvemos todo lo que pagaste, sin descuentos, en máximo 15 días calendario.</p></section>
    <section><h2>Cambios</h2>
      <p>Tu pedido incluye 2 rondas de cambios, y en cada una puedes pedir varios cambios juntos. Cambiar la fecha o el lugar del evento también cuenta como parte de una ronda. Los cambios adicionales se cotizan antes de hacerlos.</p>
      <p>Si algo falla por un error nuestro, lo corregimos sin costo y no cuenta como ronda.</p></section>
    <section><h2>Cuánto tiempo está en línea</h2>
      <p>El enlace funciona hasta 6 meses después de la fecha del evento. Si necesitas más tiempo, escríbenos antes de que termine.</p></section>
    <section id="si-te-arrepientes"><h2>Si te arrepientes</h2>
      <p>Puedes cancelar en cualquier momento antes de enviar el formulario y te devolvemos todo lo que pagaste.</p>
      <p>Al enviarlo nos pides que empecemos a trabajar en una invitación hecha con tus datos. Desde ese momento no aplica el derecho de retracto, porque la ley lo exceptúa para productos personalizados y servicios que ya empezaron con tu acuerdo. Tus demás derechos siguen iguales.</p>
      <p>Para cancelar, escríbenos por WhatsApp o por correo con tu nombre y tu pedido. Devolvemos el dinero en máximo 15 días calendario, por el medio de pago que prefieras.</p></section>
    <section><h2>Si no reconoces un pago o algo salió mal</h2>
      <p>Si pagaste en línea, puedes pedir la reversión del pago por fraude, por una compra que no pediste, o porque no recibiste el producto, llegó defectuoso o no es lo que pediste. Tienes 5 días hábiles desde que lo supiste o debiste recibirlo. Escríbenos y avisa también a tu banco o al emisor de tu medio de pago.</p></section>
    <section><h2>Preguntas y reclamos</h2>
      <p>Escríbenos al correo o al WhatsApp que están arriba. Te damos un número de radicado, con fecha y hora, para que sigas tu caso. También puedes acudir a la <SicLink />.</p></section>
    <section><h2>Tus datos personales</h2><p>Los tratamos según nuestra <Link href="/privacidad">política de privacidad</Link>.</p></section>
  </LegalPage>;
}

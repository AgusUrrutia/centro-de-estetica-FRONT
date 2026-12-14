<script setup>
// Portada del MODO DEMO. En pantallas grandes: las dos vistas a la vez (Gaby en la PC, una empleada en el celular),
// cada una es la app completa en un iframe identificado por su name ("como-gaby" / "como-empleada"); comparten datos.
// En el celular (o pantallas angostas): se elige con quién entrar y la app se abre en esta misma pestaña.
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useSesion, USUARIOS_DEMO } from '../stores/sesion';
import { almacen } from '../lib/almacen';
import { confirmar } from '../lib/dialogo';
import { mostrarError } from '../lib/ui';

const s = useSesion();
const router = useRouter();
const src = location.href.split('#')[0] + '#/';
const k = ref(0); // cambiar la key recarga los iframes
const angosta = () => window.innerWidth < 1100;
const chica = ref(angosta());
const onResize = () => { chica.value = angosta(); };
onMounted(() => window.addEventListener('resize', onResize));
onUnmounted(() => window.removeEventListener('resize', onResize));

function actualizar() { k.value++; }
async function reiniciar() {
  if (!(await confirmar('¿Volver a los datos originales de la demo? Se pierde lo que hayas cargado.', { titulo: 'Reiniciar demo', peligro: true }))) return;
  const { reiniciarDemo } = await import('../demo/motor.js');
  reiniciarDemo();
  almacen.claves().filter((x) => x.startsWith('estetica-token')).forEach((x) => almacen.del(x));
  s.limpiar();
  k.value++;
}
async function entrar(como) {
  try {
    if (s.token) await s.logout();
    await s.login(USUARIOS_DEMO[como], '');
    router.push('/');
  } catch (e) { mostrarError(e); }
}
</script>

<template>
  <div class="demo">
    <header class="demo-top">
      <div>
        <h1>✿ Centro de Estética <span class="pill ind">DEMO</span></h1>
        <p v-if="!chica">La app con datos de ejemplo de los últimos dos meses: así se ve <b>Gaby (dueña)</b> en la computadora y una <b>empleada</b> en el celular.
          Probá registrar una atención en el celular y tocá <b>Actualizar</b>: aparece en la vista de Gaby y se descuenta el stock.</p>
        <p v-else>La app con datos de ejemplo de los últimos dos meses. Elegí con quién entrar; después podés cambiar de vista desde arriba.</p>
      </div>
      <div class="row">
        <button v-if="!chica" class="btn primary" @click="actualizar">↻ Actualizar</button>
        <button class="btn" @click="reiniciar">Reiniciar datos</button>
      </div>
    </header>

    <div v-if="chica" class="elegir">
      <button class="opcion" @click="entrar('gaby')">
        <span class="ico">👩‍💼</span>
        <b>Gaby · Dueña</b>
        <small>Administración: tratamientos, precios, costos, stock, gastos, reportes y usuarios.</small>
      </button>
      <button class="opcion" @click="entrar('empleada')">
        <span class="ico">💅</span>
        <b>Camila · Empleada</b>
        <small>Registrar atenciones y el material usado, consultar stock y clientas.</small>
      </button>
    </div>

    <div v-else class="demo-vistas">
      <section class="pc">
        <div class="titulo"><b>Gaby · Dueña</b> <span>computadora</span><a href="#" @click.prevent="entrar('gaby')">pantalla completa ↗</a></div>
        <div class="marco-pc"><div class="barra"><i></i><i></i><i></i></div><iframe :key="'g' + k" name="como-gaby" :src="src" title="Vista de Gaby"></iframe></div>
      </section>
      <section class="cel">
        <div class="titulo"><b>Camila · Empleada</b> <span>celular</span><a href="#" @click.prevent="entrar('empleada')">pantalla completa ↗</a></div>
        <div class="marco-cel"><iframe :key="'e' + k" name="como-empleada" :src="src" title="Vista de la empleada"></iframe></div>
      </section>
    </div>
    <p class="pie">Otras personas de la demo: Valentina (empleada, pestañas y cejas) y Sol (encargada). Desde la vista de Gaby → Usuarios se ven todas.
      Los datos quedan guardados en este navegador.</p>
  </div>
</template>

<style scoped>
.demo{min-height:100vh;padding:16px 20px 30px;background:linear-gradient(180deg,var(--accent-soft),var(--bg) 320px)}
.demo-top{display:flex;gap:16px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;max-width:1700px;margin:0 auto 14px}
.demo-top h1{margin:0 0 4px;color:var(--accent);font-size:22px}
.demo-top p{margin:0;color:var(--muted);max-width:860px}
.demo-vistas{display:flex;gap:28px;align-items:flex-start;justify-content:center;max-width:1700px;margin:0 auto}
.pc{flex:1;min-width:0}
.cel{flex:0 0 auto}
.titulo{display:flex;gap:8px;align-items:baseline;margin:0 4px 8px}
.titulo span{color:var(--muted);font-size:13px}
.titulo a{margin-left:auto;font-size:13px;color:var(--accent)}
.marco-pc{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff;box-shadow:0 12px 40px rgba(43,34,38,.12)}
.marco-pc .barra{height:30px;background:#f1ecee;display:flex;gap:6px;align-items:center;padding:0 12px}
.marco-pc .barra i{width:11px;height:11px;border-radius:50%;background:#d9cdd2}
.marco-pc iframe{width:100%;height:calc(100vh - 190px);min-height:640px;border:0;display:block}
.marco-cel{width:410px;height:min(850px,calc(100vh - 130px));min-height:640px;border:12px solid #2b2226;border-radius:44px;overflow:hidden;background:#fff;box-shadow:0 12px 40px rgba(43,34,38,.25)}
.marco-cel iframe{width:100%;height:100%;border:0;display:block}
.pie{text-align:center;color:var(--muted);font-size:13px;margin-top:16px}
@media (max-width:1100px){.demo-vistas{flex-direction:column;align-items:stretch}.cel{align-self:center}}
.elegir{display:grid;gap:14px;max-width:520px;margin:10px auto 0}
.opcion{display:grid;grid-template-columns:52px 1fr;grid-template-rows:auto auto;column-gap:12px;text-align:left;align-items:center;
  padding:16px;border:1px solid var(--line);border-radius:14px;background:#fff;cursor:pointer;font:inherit;color:inherit;box-shadow:0 6px 20px rgba(43,34,38,.08)}
.opcion:active{transform:scale(.99)}
.opcion .ico{grid-row:1/3;font-size:34px;text-align:center}
.opcion b{font-size:17px;color:var(--accent)}
.opcion small{color:var(--muted);font-size:13.5px}
</style>

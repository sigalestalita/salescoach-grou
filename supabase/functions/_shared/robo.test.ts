import { assertEquals } from "jsr:@std/assert@1";
import { EventoAgenda, planejar, reuniaoDaChamada, RoboExistente, roboDaChamada } from "./robo.ts";
import { meetingKeys } from "./calendar.ts";

const agora = new Date("2026-11-03T12:00:00Z");
const fim = new Date("2026-11-04T12:00:00Z");
const ev = (id: string, h: number, extra: Partial<EventoAgenda> = {}): EventoAgenda => ({
  id, title: id, start: new Date(agora.getTime() + h * 3600_000).toISOString(),
  end: new Date(agora.getTime() + (h + 1) * 3600_000).toISOString(),
  joinUrl: "https://meet.google.com/abc-defg-hij", declined: false, externo: true, gravada: false, ...extra,
});
const robo = (calendar_event_id: string, start_at: string, extra: Partial<RoboExistente> = {}): RoboExistente => ({
  id: "r-" + calendar_event_id, calendar_event_id, start_at, meeting_url: "https://meet.google.com/abc-defg-hij",
  status: "agendado", automatico: true, provider_bot_id: "bot", ...extra,
});
const tipos = (a: { tipo: string; ev?: { id: string }; robo?: { calendar_event_id: string | null } }[]) =>
  a.map((x) => `${x.tipo}:${x.ev?.id ?? x.robo?.calendar_event_id}`);

Deno.test("robô automático: cada modo escolhe as reuniões certas", () => {
  const eventos = [
    ev("cliente", 2), ev("interna", 3, { externo: false }), ev("sem-link", 4, { joinUrl: null }),
    ev("recusada", 5, { declined: true }), ev("outra-plataforma", 6, { joinUrl: "https://whereby.com/x" }),
    ev("ja-gravada", -0.1, { gravada: true }), ev("comecou-agora", -0.2), ev("comecou-ha-1h", -1),
  ];
  assertEquals(tipos(planejar(eventos, [], "desligado", agora, fim)), []);
  assertEquals(tipos(planejar(eventos, [], "clientes", agora, fim)), ["criar:cliente", "criar:comecou-agora"]);
  assertEquals(tipos(planejar(eventos, [], "todas", agora, fim)), ["criar:cliente", "criar:interna", "criar:comecou-agora"]);
});

Deno.test("robô automático: respeita a exceção do vendedor e não duplica", () => {
  const eventos = [ev("a", 2), ev("b", 3), ev("c", 4)];
  const robos = [
    robo("a", eventos[0].start, { status: "cancelado" }), // "não gravar esta reunião"
    robo("b", eventos[1].start), // já agendado no mesmo horário
    robo("c", eventos[2].start, { status: "erro" }),
  ];
  assertEquals(tipos(planejar(eventos, robos, "todas", agora, fim)), []);
});

Deno.test("robô automático: remarca, tira e devolve conforme a agenda muda", () => {
  const eventos = [ev("mudou-hora", 5), ev("virou-interna", 3, { externo: false }), ev("recusou", 4, { declined: true })];
  const robos = [
    robo("mudou-hora", eventos[0].start.replace("17:00", "16:00")),
    robo("virou-interna", eventos[1].start),
    robo("recusou", eventos[2].start, { automatico: false }),
    robo("sumiu", new Date(agora.getTime() + 6 * 3600_000).toISOString()),
    robo("fora-da-janela", new Date(agora.getTime() + 30 * 3600_000).toISOString()),
  ];
  assertEquals(tipos(planejar(eventos, robos, "clientes", agora, fim)), [
    "remarcar:mudou-hora", "tirar:virou-interna", "tirar:recusou", "tirar:sumiu",
  ]);
  // Desligar tira os automáticos, mas o robô que o vendedor mandou fica.
  const enviado = robo("mudou-hora", eventos[0].start, { automatico: false });
  assertEquals(tipos(planejar([eventos[0]], [enviado], "desligado", agora, fim)), []);
  assertEquals(tipos(planejar([eventos[0]], [robo("mudou-hora", eventos[0].start)], "desligado", agora, fim)), ["tirar:mudou-hora"]);
});

Deno.test("extensão: acha o robô da chamada pelo evento ou pelo link", () => {
  const linha = (id: string, calendar_event_id: string | null, meeting_url: string, status = "agendado", escolha: string | null = null) =>
    ({ id, calendar_event_id, meeting_url, status, escolha });
  const robos = [
    linha("novo", "ev-1", "https://meet.google.com/abc-defg-hij", "cancelado", "extensao"),
    linha("velho", "ev-1", "https://meet.google.com/abc-defg-hij"),
    linha("zoom", null, "https://us02web.zoom.us/j/12345678901?pwd=x"),
  ];
  const chavesDe = (u: string) => meetingKeys([u]);
  // Vale o pedido mais novo: aqui, a troca para a extensão.
  assertEquals(roboDaChamada(robos, { eventId: "ev-1", chaves: [], chavesDe })?.id, "novo");
  assertEquals(roboDaChamada(robos, { eventId: null, chaves: meetingKeys(["https://meet.google.com/abc-defg-hij?authuser=0"]), chavesDe })?.id, "novo");
  assertEquals(roboDaChamada(robos, { eventId: null, chaves: meetingKeys(["https://zoom.us/wc/join/12345678901"]), chavesDe })?.id, "zoom");
  assertEquals(roboDaChamada(robos, { eventId: "outro", chaves: meetingKeys(["https://meet.google.com/zzz-zzzz-zzz"]), chavesDe }), null);
  // Link no formato meet.google.com/meet/<código>.
  assertEquals(meetingKeys(["https://meet.google.com/meet/pad-oqzd-ugp?authuser=0"]), ["meet:pad-oqzd-ugp"]);
  // Mesmo evento, mas a chamada aberta é em outro link: o robô não está nela.
  assertEquals(roboDaChamada(robos, { eventId: "ev-1", chaves: meetingKeys(["https://meet.google.com/meet/pad-oqzd-ugp"]), chavesDe }), null);
});

Deno.test("uma reunião por chamada: a do coach, a da extensão ou nenhuma", () => {
  const chaves = (u: string) => meetingKeys([u]);
  const robo = { id: "r1", calendar_event_id: "ev1", meeting_url: "https://meet.google.com/dtw-diqa-nwk" };
  const m = (o: Partial<{ id: string; status: string; meeting_bot_id: string | null; calendar_event_id: string | null; meeting_url: string | null }>) =>
    ({ id: "x", status: "completo", meeting_bot_id: null, calendar_event_id: null, meeting_url: null, ...o });

  // Coach ao vivo ligado a este robô vem primeiro.
  assertEquals(reuniaoDaChamada([m({ id: "ext", calendar_event_id: "ev1" }), m({ id: "coach", meeting_bot_id: "r1", status: "ao_vivo" })], robo, chaves)?.id, "coach");
  // Gravação da extensão do mesmo evento (link com ?authuser=0).
  assertEquals(reuniaoDaChamada([m({ id: "ext", calendar_event_id: "ev1", meeting_url: "https://meet.google.com/dtw-diqa-nwk?authuser=0" })], robo, chaves)?.id, "ext");
  // Mesmo link, sem agenda.
  assertEquals(reuniaoDaChamada([m({ id: "ext", meeting_url: "https://meet.google.com/dtw-diqa-nwk" })], { ...robo, calendar_event_id: null }, chaves)?.id, "ext");
  // Outra sala com o mesmo evento, reunião de outro robô ou de outra chamada: nenhuma.
  assertEquals(reuniaoDaChamada([m({ calendar_event_id: "ev1", meeting_url: "https://meet.google.com/aaa-bbbb-ccc" })], robo, chaves), null);
  assertEquals(reuniaoDaChamada([m({ calendar_event_id: "ev1", meeting_bot_id: "r0" })], robo, chaves), null);
  assertEquals(reuniaoDaChamada([m({ calendar_event_id: "ev2" })], robo, chaves), null);
});

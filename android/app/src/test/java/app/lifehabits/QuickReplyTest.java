package app.lifehabits;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35, application = android.app.Application.class)
public class QuickReplyTest {

    @Test
    public void onlyLifesServerGetsThePass() {
        assertTrue(QuickReplyReceiver.allowed("https://abcdefghijklmnopqrst.supabase.co/functions/v1/duo-reply"));
        assertFalse(QuickReplyReceiver.allowed("http://abcdefghijklmnopqrst.supabase.co/functions/v1/duo-reply"));
        assertFalse(QuickReplyReceiver.allowed("https://evil.example/functions/v1/duo-reply"));
        assertFalse(QuickReplyReceiver.allowed("https://abcdefghijklmnopqrst.supabase.co.evil.example/functions/v1/duo-reply"));
        assertFalse(QuickReplyReceiver.allowed(""));
        assertFalse(QuickReplyReceiver.allowed(null));
    }

    @Test
    public void sendPostsTheReplyAndKnowsARefusal() throws Exception {
        List<String> got = Collections.synchronizedList(new ArrayList<>());
        try (ServerSocket server = new ServerSocket(0, 2, InetAddress.getByName("127.0.0.1"))) {
            Thread answering = new Thread(() -> {
                answer(server, "200 OK", got);
                answer(server, "403 Forbidden", got);
            });
            answering.start();
            String url = "http://127.0.0.1:" + server.getLocalPort() + "/";
            assertTrue(QuickReplyReceiver.send(url, "pass", "id-1", "مرحبا"));
            assertFalse(QuickReplyReceiver.send(url, "pass", "id-2", "again"));
            answering.join(5000);
        }
        assertTrue(got.get(0).contains("\"text\":\"مرحبا\""));
        assertTrue(got.get(0).contains("\"token\":\"pass\""));
    }

    /** One request read to the end of its body, then answered. */
    private static void answer(ServerSocket server, String status, List<String> got) {
        try (Socket s = server.accept()) {
            InputStream in = s.getInputStream();
            ByteArrayOutputStream head = new ByteArrayOutputStream();
            while (!head.toString("ISO-8859-1").endsWith("\r\n\r\n")) head.write(in.read());
            int length = 0;
            for (String line : head.toString("ISO-8859-1").split("\r\n"))
                if (line.toLowerCase(Locale.ROOT).startsWith("content-length:")) length = Integer.parseInt(line.substring(15).trim());
            byte[] body = new byte[length];
            new DataInputStream(in).readFully(body);
            got.add(new String(body, StandardCharsets.UTF_8));
            s.getOutputStream().write(("HTTP/1.1 " + status + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new AssertionError(e);
        }
    }

    @Test
    public void withNoPassTheReplyIsKeptWithAnId() throws Exception {
        Context context = RuntimeEnvironment.getApplication();
        QuickStore.take(context);
        QuickReplyReceiver.deliver(context, null, null, "on my way");
        JSONArray queue = new JSONArray(QuickStore.take(context));
        assertEquals(1, queue.length());
        JSONObject log = queue.getJSONObject(0);
        assertEquals("on my way", log.getString("text"));
        assertEquals(36, log.getString("id").length());
    }
}

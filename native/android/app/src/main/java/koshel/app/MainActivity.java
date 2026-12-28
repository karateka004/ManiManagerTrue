package koshel.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

// Пакет кода (namespace) — свой и постоянный: идентификатор приложения меняется в
// native/app.config.json, и папки из-за этого переименовывать не нужно.
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}

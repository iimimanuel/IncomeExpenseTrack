package __PACKAGE__

import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import android.util.Base64
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.security.NoSuchAlgorithmException
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

class PocketPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(PocketSpeech(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

class PocketSpeech(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private var pending: Promise? = null
  private val requestCode = 28413
  init {
    context.addActivityEventListener(object : BaseActivityEventListener() {
      override fun onActivityResult(activity: Activity, request: Int, result: Int, data: Intent?) {
        if (request != requestCode) return
        val promise = pending ?: return
        pending = null
        if (result == Activity.RESULT_OK) promise.resolve(data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull() ?: "")
        else promise.resolve("")
      }
    })
  }
  override fun getName() = "PocketSenseAndroid"

  @ReactMethod
  fun syncReceiptWidget(snapshot: String, promise: Promise) {
    try {
      ReceiptWidget.sync(context, snapshot)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("RECEIPT_WIDGET_UPDATE", "Could not refresh the receipt widget.", error)
    }
  }

  @ReactMethod
  fun derivePinHash(pin: String, salt: String, iterations: Int, promise: Promise) {
    try {
      val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
      val password = pin.toCharArray()
      try {
        val spec = PBEKeySpec(password, Base64.decode(salt, Base64.NO_WRAP), iterations, 256)
        try {
          val hash = factory.generateSecret(spec).encoded
          try {
            promise.resolve(Base64.encodeToString(hash, Base64.NO_WRAP))
          } finally {
            hash.fill(0)
          }
        } finally {
          spec.clearPassword()
        }
      } finally {
        password.fill('\u0000')
      }
    } catch (_: NoSuchAlgorithmException) {
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("PIN_HASH_FAILED", "Could not check the PIN.", error)
    }
  }

  @ReactMethod fun recognize(promise: Promise) {
    if (pending != null) { promise.reject("BUSY", "Speech recognition is already open."); return }
    val activity = currentActivity
    if (activity == null) { promise.reject("NO_ACTIVITY", "Open Pocket Sense before using voice entry."); return }
    activity.runOnUiThread {
      try {
        pending = promise
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Describe an expense or income")
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        activity.startActivityForResult(intent, requestCode)
      } catch (error: Exception) { pending = null; promise.reject("SPEECH_UNAVAILABLE", "No speech recognizer is installed.", error) }
    }
  }
}
